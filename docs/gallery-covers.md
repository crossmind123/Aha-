# 作品广场封面发布

广场使用阿里云 OSS 按需生成 WebP。只有已发布版本目录下未签名的封面会转换。缩略图无法展示时回退一次原地址。首页根据当前会话、分类标识、排序和搜索条件重新请求，不在账号间共享列表响应。

## 超大图

当 OSS 返回 ImageTooLarge 时，可以为已审核的公开作品预生成缩略图。检查所属作品和版本，去除元数据，按最长边 960 像素导出 WebP，保留原文件。每个版本对应一张封面，版本 ID 必须与 URL 中 versions 后的目录一致。

将生成的文件放在发布机独立目录中，命名为 gallery-版本ID.webp。以下示例在发布机上从该目录生成可用版本清单，并在构建后把对应文件放入静态资源目录。目录中只放当前仍允许公开展示的缩略图，不要把用户文件提交到 Git。

```bash
set -euo pipefail
: "${COVER_DIR:?Set COVER_DIR to the approved WebP directory}"
export VITE_GALLERY_LARGE_COVERS="$(find "$COVER_DIR" -maxdepth 1 -type f -name 'gallery-*.webp' -exec basename {} .webp \; | sed 's/^gallery-//' | sort -u | paste -sd, -)"
npm run build
if [ -n "$VITE_GALLERY_LARGE_COVERS" ]; then
  cp "$COVER_DIR"/gallery-*.webp dist/assets/
fi
```

未提供清单的版本会尝试 OSS 处理，超限后可能下载原图。撤销作品时同步移除对应的缩略图、刷新该文件的 CDN 缓存并更新清单。

## 验收

先跑 `node --test tests/*.test.cjs` 和 `npx playwright test tests/gallery-loading.spec.ts`。先增量上传新资源，核对 CDN 响应后再原子替换入口。保留旧资源供已打开的页面使用。回滚只需恢复已备份入口。
