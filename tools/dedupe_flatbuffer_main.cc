// Copyright 2025 The ODML Authors.
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//      http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

// A tool to optimize a flatbuffer model by deduping buffers and stripping
// debug strings.

#include <cstdint>
#include <memory>
#include <string>

#include "absl/flags/flag.h"  // from @com_google_absl
#include "absl/log/absl_check.h"  // from @com_google_absl
#include "absl/log/absl_log.h"  // from @com_google_absl
#include "absl/status/statusor.h"  // from @com_google_absl
#include "flatbuffers/detached_buffer.h"  // from @flatbuffers
#include "flatbuffers/flatbuffer_builder.h"  // from @flatbuffers
#include "flatbuffers/reflection_generated.h"  // from @flatbuffers
#include "flatbuffers/vector.h"  // from @flatbuffers
#include "third_party/gloop/base/init_google.h"
#include "third_party/gloop/strings/human_readable.h"
#include "third_party/mediapipe/framework/port/file_helpers.h"
#include "runtime/util/memory_mapped_file.h"
#include "tools/dedupe_flatbuffer.h"
#include "tensorflow/compiler/mlir/lite/schema/mutable/schema_generated.h"  // from @org_tensorflow
#include "tensorflow/compiler/mlir/lite/schema/schema_reflection_data.h"  // from @org_tensorflow
#include "tflite/model_builder.h"  // from @litert

ABSL_FLAG(std::string, model_path, "",
          "Path to the input TFLite flatbuffer model.");
ABSL_FLAG(std::string, output_path, "",
          "Path to the output TFLite flatbuffer model.");

ABSL_FLAG(bool, dedupe_model, true, "Removes duplicate model stuff.");
ABSL_FLAG(bool, strip_debug_strings, true, "Removes debug strings.");

namespace {

bool IsModelSupported(const tflite::ModelT& model) {
  for (const auto& buffer : model.buffers) {
    if (buffer->offset > 0) {
      ABSL_LOG(INFO) << "Extended buffers are not supported.";
      return false;
    }
  }
  for (const auto& subgraph : model.subgraphs) {
    for (const auto& oper : subgraph->operators) {
      if (oper->large_custom_options_offset > 0) {
        ABSL_LOG(INFO) << "Large custom options offsets are not supported.";
        return false;
      }
    }
  }
  return true;
}

void StripDebugStrings(tflite::ModelT& model) {
  ABSL_LOG(INFO) << "Stripping debug strings";
  for (auto& subgraph : model.subgraphs) {
    subgraph->name.clear();
    for (auto& tensor : subgraph->tensors) {
      tensor->name.clear();
    }
  }
}

}  // namespace

int main(int argc, char* argv[]) {
  InitGoogle(argv[0], &argc, &argv, /*remove_flags=*/true);

  std::string model_path = absl::GetFlag(FLAGS_model_path);
  auto file = ::litert::lm::MemoryMappedFile::Create(model_path);
  ABSL_CHECK_OK(file);

  const char* model_data = reinterpret_cast<const char*>(file.value()->data());
  std::unique_ptr<tflite::FlatBufferModel> flat_buffer_model =
      tflite::FlatBufferModel::VerifyAndBuildFromBuffer(model_data,
                                                        file.value()->length());
  if (!flat_buffer_model) {
    ABSL_LOG(ERROR) << "Failed to read flatbuffer model";
    return 1;
  }
  auto model = std::make_unique<tflite::ModelT>();
  flat_buffer_model->GetModel()->UnPackTo(model.get());

  ABSL_CHECK(IsModelSupported(*model));

  if (absl::GetFlag(FLAGS_strip_debug_strings)) {
    StripDebugStrings(*model);
  }

  flatbuffers::FlatBufferBuilder builder;
  auto new_model = tflite::CreateModel(builder, model.get());
  tflite::FinishModelBuffer(builder, new_model);
  std::string serialized_model(
      reinterpret_cast<const char*>(builder.GetBufferPointer()),
      builder.GetSize());

  if (absl::GetFlag(FLAGS_dedupe_model)) {
    ABSL_LOG(INFO) << "Deduplicating model";
    ABSL_CHECK_EQ(tflite::schema_reflection_data_size(), 1);
    const ::reflection::Schema* schema =
        ::reflection::GetSchema(tflite::schema_reflection_data_create()->data);

    absl::StatusOr<flatbuffers::DetachedBuffer> deduped_buffer =
        litert::lm::DedupeFlatBuffer(
            *schema, reinterpret_cast<const uint8_t*>(serialized_model.data()));
    ABSL_CHECK_OK(deduped_buffer);
    serialized_model =
        std::string(reinterpret_cast<const char*>(deduped_buffer->data()),
                    deduped_buffer->size());
  }

  std::string output_path = absl::GetFlag(FLAGS_output_path);
  if (output_path.empty()) {
    output_path = model_path + ".optimized";
  }
  ABSL_CHECK_OK(mediapipe::file::SetContents(output_path, serialized_model));
  ABSL_LOG(INFO) << "Wrote optimized model to: " << output_path;
  ABSL_LOG(INFO) << "Model size: "
                 << strings::HumanReadableNumBytes::ToString(
                        serialized_model.size());
  return 0;
}
