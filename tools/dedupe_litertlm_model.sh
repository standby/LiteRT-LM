#!/bin/bash

# Script to dedupe the flatbuffers within a litertlm model.
#
# This will also strip submodel and tensor names from the flatbuffers to
# reduce the size and increase duplication which can then be removed.
#
# Example usage:
#   ./tools/dedupe_litertlm_model.sh \
#     -m model.litertlm \
#     -o model_deduped.litertlm \
#     -t /tmp/temp_dir

workspace_dir="$(bazel info workspace)"
if [[ -z "${workspace_dir}" ]]; then
  echo "Error: Failed to determine bazel workspace."
  exit 1
fi
cd "${workspace_dir}" || exit

model_path=""
output_path=""
temp_dir=""

while getopts "m:o:t:h" opt; do
  case "${opt}" in
    m) model_path="${OPTARG}" ;;
    o) output_path="${OPTARG}" ;;
    t) temp_dir="${OPTARG}" ;;
    h|*)
      echo "Usage: $0 -m <model_path> -o <output_path> -t <temp_dir>"
      exit 1
      ;;
  esac
done

shopt -s nocaseglob

# Ensure that everything was passed in.
if [[ -z "${model_path}" ]]; then
  echo "Error: -m model_path is not set."
  exit 1
fi
if [[ ! -f "${model_path}" ]]; then
  echo "Error: ${model_path} not found."
  exit 1
fi
if [[ -z "${output_path}" ]]; then
  echo "Error: -o output_path is not set."
  exit 1
fi
# Ensure the folder of output_path exists.
if [[ ! -d "$(dirname "${output_path}")" ]]; then
  echo "Error: ${output_path} directory not found."
  exit 1
fi
if [[ -z "${temp_dir}" ]]; then
  echo "Error: -t temp_dir is not set."
  exit 1
fi
if [[ ! -d "${temp_dir}" ]]; then
  echo "Creating directory: ${temp_dir}"
  mkdir -p "${temp_dir}" || { echo "Failed to create directory: ${temp_dir}"; exit 1; }
fi

orig_dir="${temp_dir}/orig"
mkdir -p "${orig_dir}" || { echo "Failed to create directory: ${orig_dir}"; exit 1; }
opt_dir="${temp_dir}/opt"
mkdir -p "${opt_dir}" || { echo "Failed to create directory: ${opt_dir}"; exit 1; }

ext="${model_path##*.}"
if [[ "${ext}" != "litertlm" ]]; then
  echo "Error: Unknown model extension: ${ext}"
  exit 1
fi

echo "Extracting model to: ${opt_dir}."
bazel run //python/litert_lm_builder:litertlm_peek_main -- \
  --litertlm_file="${model_path}" \
  --dump_files_dir="${opt_dir}" || exit
mv "${opt_dir}"/*.tflite "${orig_dir}"

for model in "${orig_dir}"/*; do
  echo "Optimizing: ${model}"
  opt_model="${opt_dir}/$(basename "${model}")"
  bazel run //tools:dedupe_flatbuffer_main -- \
    --model_path="${model}" \
    --output_path="${opt_model}" || exit
done

echo "Bundling optimized model to ${output_path}"
bazel run //python/litert_lm_builder:litertlm_builder_cli -- toml \
  --path "${opt_dir}/model.toml" output \
  --path "${output_path}" || exit

