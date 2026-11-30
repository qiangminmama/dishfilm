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
  - 冰箱识别: `FRIDGE_PROVIDER=ark` 以及 `ARK_FRIDGE_MODEL=<视觉模型 ID>` (默认 `mock`)
  - 分镜规划: `PLANNER_PROVIDER=ark` 以及 `ARK_PLANNER_MODEL=<对话模型 ID>`
  - 参考图: `IMAGE_PROVIDER=ark` 以及 `ARK_IMAGE_MODEL=<图片模型 ID>`
- 配额 (每月): `FREE_MONTHLY_FRIDGE_SCANS=10`, `PRO_MONTHLY_FRIDGE_SCANS=100`。冰箱扫描失败也计入配额。
- 模型 ID 可以是模型名或 `ep-` 开头的推理接入点 ID。账号未开通模型时, 调用会返回 `ModelNotOpen`。
- 生产环境保持 `BILLING_DEV_GRANT=false` 和 `APPLE_ALLOW_SANDBOX=false`。
- 订阅配置:
  - `BILLING_PROVIDER=apple`
  - `APPLE_BUNDLE_ID=com.dishfilm.app`
  - `APPLE_PRO_PRODUCT_IDS=com.dishfilm.pro.monthly,com.dishfilm.pro.yearly`
  - 把 Apple Root CA G3 下载到 `backend/certs/AppleRootCA-G3.cer`, 并在 `.env` 中设置
    `APPLE_ROOT_CERT_PATH=/app/certs/AppleRootCA-G3.cer`。详见 `backend/certs/README.md`。
  - 在 App Store Connect 创建对应的自动续期订阅产品, 并把
    `https://<你的域名>/v1/billing/apple/notifications` 配置为生产与沙盒通知 URL。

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

## 7. 应用内购买 (iOS)

后端已完成 StoreKit 2 JWS 验证, 不再返回 501:

- App 购买成功后把 `Transaction.jwsRepresentation` 发到 `POST /v1/billing/verify`。服务端会校验:
  ES256 签名、Apple 证书链、叶子证书 OID `1.2.840.113635.100.6.11.1`、中间证书 OID
  `1.2.840.113635.100.6.2.1`、BasicConstraints、bundle ID、产品 ID 和 `appAccountToken`。
- 默认拒绝 `Sandbox` / `Xcode` 环境; 只有显式设置 `APPLE_ALLOW_SANDBOX=true` 时才接受, 生产环境保持 false。
- 续订、退款和撤销通过 `POST /v1/billing/apple/notifications` (App Store Server Notifications V2) 更新。
- 未配置 `APPLE_BUNDLE_ID` 或 `APPLE_ROOT_CERT_PATH` 时, 验证接口返回 `503 billing_not_configured`。
- 恢复购买: App 的 `/paywall` 和 `/settings` 提供 Restore purchases; 恢复码可用于在新设备上取回同一账户。
- Android 目前不销售订阅, `/v1/billing/verify` 只接受 `platform=ios`。

上线前确认:

1. App Store Connect 中的产品 ID 与 `APPLE_PRO_PRODUCT_IDS` 完全一致。
2. `backend/certs/AppleRootCA-G3.cer` 存在, 且 `APPLE_ROOT_CERT_PATH` 指向容器内路径。
3. 通知 URL 已填写生产与沙盒两个地址。
4. 用 Sandbox 沙盒账号完整走一遍购买、续订、退款和恢复购买。

## 8. 上线前其他检查

- 使用 HTTPS 反向代理(例如 Caddy 或 Nginx), 不要直接对公网暴露 8787 端口。
- 视频和识别效果、成本需要用真实 Key 验证; 营养数据仅为估算。
- 隐私政策与服务条款: 默认链接指向仓库 `legal/` 下的 Markdown。上架前请改成正式托管地址,
  并在 App Store Connect 填写隐私政策 URL; 也可用 `EXPO_PUBLIC_PRIVACY_URL` 和
  `EXPO_PUBLIC_TERMS_URL` 覆盖。
- 账户删除: App 内 `Account -> Delete account` 会删除账户、会话、照片、生成内容、使用计数和订阅记录,
  并尽力删除磁盘上的图片文件。

## 9. 移动端 (iOS / Android, Expo)

移动端代码在 `mobile/` 目录, 详细说明见 `mobile/README.md`。

- 手机无法访问电脑的 `localhost`。在 `mobile/.env.local` 中设置电脑的局域网 IP:
  ```
  EXPO_PUBLIC_API_URL=http://192.168.1.20:8787
  ```
- 手机和电脑需在同一局域网, 并允许防火墙放行 8787 端口。
- 启动:
  ```bash
  cd mobile
  npm install
  npx expo start
  ```
- 订阅页 `/paywall`、账户页 `/settings` (恢复码、恢复购买、删除账户) 已加入。
- `expo-iap` 是原生模块, Expo Go 不包含它。测试购买和恢复必须使用 development build 或 EAS 构建:
  ```bash
  cd mobile
  npx eas-cli@latest build --profile development --platform ios
  ```
- 正式构建:
  ```bash
  npx eas-cli@latest build --profile production --platform ios
  npx eas-cli@latest submit --platform ios
  ```

## 10. 已知限制

- 本指南中的 Docker 镜像尚未在有 Docker 的机器上构建验证, 首次部署请留意构建日志。
- 默认配置下 `/v1/previews` 生成的是 demo 占位视频, 不是 AI 生成视频。
- 营养与热量数据为估算值, 冰箱保质期为计划用默认值, 不构成食品安全建议。
- Android 端不销售订阅; 需要时再接入 Google Play Billing。
