PRAGMA foreign_keys = OFF;

DELETE FROM Favorite;
DELETE FROM Asset;
DELETE FROM User;

PRAGMA foreign_keys = ON;

INSERT INTO User (id, username, role) VALUES
('user_test_001', 'tester', 'user'),
('admin_test_001', 'adminer', 'admin');

INSERT INTO Asset (
  id, uploadToken, title, category, tags, previewUrl, fileUrls,
  authorId, authorName, status, downloadCount, createdAt, updatedAt
) VALUES
(
  'asset_pending_001',
  NULL,
  '待审核素材A',
  'icon',
  '线性,蓝色',
  'data/private/icon/2026-04-16/asset_pending_001/preview.svg',
  '{"ai":"data/private/icon/2026-04-16/asset_pending_001/source.ai","svg":"data/private/icon/2026-04-16/asset_pending_001/source.svg","png":"data/private/icon/2026-04-16/asset_pending_001/source.png"}',
  'user_test_001',
  'tester',
  'pending',
  0,
  datetime('now'),
  datetime('now')
),
(
  'asset_published_001',
  NULL,
  '已发布素材B',
  'icon',
  '3D,渐变',
  'data/public/icon/2026-04-16/asset_published_001/preview.svg',
  '{"ai":"data/public/icon/2026-04-16/asset_published_001/source.ai","svg":"data/public/icon/2026-04-16/asset_published_001/source.svg","png":"data/public/icon/2026-04-16/asset_published_001/source.png"}',
  'admin_test_001',
  'adminer',
  'published',
  12,
  datetime('now'),
  datetime('now')
),
(
  'asset_rejected_001',
  NULL,
  '已驳回素材C',
  'icon',
  '扁平,手绘',
  'data/private/icon/2026-04-16/asset_rejected_001/preview.svg',
  '{"ai":"data/private/icon/2026-04-16/asset_rejected_001/source.ai","svg":"data/private/icon/2026-04-16/asset_rejected_001/source.svg","png":"data/private/icon/2026-04-16/asset_rejected_001/source.png"}',
  'user_test_001',
  'tester',
  'rejected',
  2,
  datetime('now'),
  datetime('now')
);

INSERT INTO Favorite (id, userId, assetId) VALUES
('fav_001', 'user_test_001', 'asset_published_001');
