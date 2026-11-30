# DishFilm 部署指南 / Deployment Guide

仓库: https://github.com/qiangminmama/dishfilm

## 1. 服务器准备

需要一台 Linux 服务器(或本机) 并安装 Docker 和 Docker Compose v2。

```bash
docker --version
docker compose version
```

## 2. 从 GitHub 拉取代码

```bash
git clone https://github.com/qiangminmama/dishfilm.git
cd dishfilm
```

更新到最新版本:

```bash
git pull origin main
```

## 3. 配置环境变量

```bash
cp backend/.env.example backend/.env
```

编辑 `backend/.env`:

- 默认 `PREVIEW_PROVIDER=demo` 和 `RECOGNITION_PROVIDER=mock`, 不需要任何 AI Key 即可运行。
- 接入真实 AI 时, 填写 `ARK_API_KEY`, 并设置:
  - `PREVIEW_PROVIDER=seedance`
  - `RECOGNITION_PROVIDER=ark` 以及 `ARK_VISION_MODEL=<支持图片输入的视觉模型 ID>`
- 生产环境保持 `BILLING_DEV_GRANT=false`。

`backend/.env` 包含密钥, 已被 `.gitignore` 排除, 不要提交。

## 4. 启动

```bash
docker compose up -d --build
```

## 5. 检查

```bash
curl http://localhost:8787/actuator/health
# 期望: {"status":"UP"}

curl -X POST http://localhost:8787/v1/auth/anonymous
# 期望: 返回 token 等字段
```

查看日志:

```bash
docker compose logs -f api
```

停止 / 重启:

```bash
docker compose down        # 停止, 数据保留在 volume 中
docker compose up -d       # 再次启动
```

## 6. 数据

- SQLite 数据库和上传文件保存在 Docker volume `dishfilm-data` (容器内 `/app/data`)。
- 备份:
  ```bash
  docker run --rm -v dishfilm_dishfilm-data:/data -v "$PWD":/backup alpine tar czf /backup/dishfilm-data.tgz -C /data .
  ```
- 当前使用 SQLite, 只能单实例运行。需要多实例部署时, 应先迁移到 PostgreSQL 等数据库。

## 7. 上线前必须完成

- 应用内购买凭证验证(App Store Server API / Google Play Developer API)。目前 `/v1/billing/verify` 返回 501。
- HTTPS 反向代理(例如 Caddy 或 Nginx), 不要直接对公网暴露 8787 端口。
- 视频和识别效果、成本需要用真实 Key 验证; 营养数据仅为估算。

## 8. 已知限制

- 本指南中的 Docker 镜像尚未在有 Docker 的机器上构建验证, 首次部署请留意构建日志。
- 默认配置下 `/v1/previews` 生成的是 demo 占位视频, 不是 AI 生成视频。
