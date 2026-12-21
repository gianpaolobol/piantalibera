# [Claude] H-15 — servizio di render nel cloud su una macchina con GPU NVIDIA (docs/render-cloud.md) — 2026-12-18
# Costruzione dalla radice del repository:  docker build -f server/rt-cloud/Dockerfile -t pianta-libera-rt-cloud .
# Avvio:  docker run --gpus all -e RT_CLOUD_TOKEN=… -p 8790:8790 pianta-libera-rt-cloud
# La grafica di Chrome passa per Vulkan: serve il NVIDIA Container Toolkit con la capacità «graphics».
FROM mcr.microsoft.com/playwright:v1.63.0-noble
ENV NVIDIA_VISIBLE_DEVICES=all NVIDIA_DRIVER_CAPABILITIES=graphics,compute,utility,display \
    NODE_ENV=production PORT=8790 HOST=0.0.0.0
RUN apt-get update && apt-get install -y --no-install-recommends libvulkan1 vulkan-tools mesa-vulkan-drivers && rm -rf /var/lib/apt/lists/* \
 && mkdir -p /usr/share/vulkan/icd.d && printf '{"file_format_version":"1.0.0","ICD":{"library_path":"libGLX_nvidia.so.0","api_version":"1.3"}}' > /usr/share/vulkan/icd.d/nvidia_icd.json
WORKDIR /app
COPY server/rt-cloud/package.json server/rt-cloud/
RUN cd server/rt-cloud && npm install --omit=dev --no-audit --no-fund
COPY shared/ shared/
COPY server/rt-cloud/server.mjs server/rt-cloud/
COPY public/ public/
USER pwuser
EXPOSE 8790
CMD ["node", "server/rt-cloud/server.mjs"]
