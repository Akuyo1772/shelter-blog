---
title: 镜头如何抵达一排书
published: 2026-12-08
category: 技术
tags: [Three.js, 空间]
description: 在两个固定视点间，同时移动相机和注视点。
featured: true
---
## 位置与方向

让镜头从 A 到 B，最简单的办法是给定进度 $t$，计算位置 $P=(1-t)A+tB$。

```ts
camera.position.lerpVectors(start, end, t)
camera.lookAt(target)
```

## 停下来的瞬间

给进度加上缓入缓出，靠近书架时就能慢慢停下。注视点也用同一个进度插值，避免起步时突然转头。
