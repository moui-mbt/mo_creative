# Star Merge

4×4 星核合成小游戏。方向键或滑动推动全部星核，相同数字合并并加分；
棋盘填满且无法移动时结束。核心逻辑在 `game/`，浏览器 Toy 在
`toy_source/` + `toy_wasm/`。

## 操作

| 输入 | 动作 |
|---|---|
| 方向键 / WASD | 推动星核 |
| 手机滑动 | 推动星核 |
| 点击 / Space / Enter | 游戏结束后重开 |
| R | 立即重开 |

## 本地测试

```sh
moon test examples/star_merge/game --target native
moon test examples/star_merge/game --target wasm-gc
moon check examples/star_merge/toy_wasm --target wasm-gc
```

## 打包与试玩

```sh
node examples/star_merge/package-toy.mjs
cd artifacts/star-merge-toy
python3 -m http.server 8080
```

打开 `http://127.0.0.1:8080/`。打包脚本会生成
`artifacts/star-merge-toy.zip` 和对应的 size/hash 报告，并检查入口、
相对路径、扩展名和 1 MiB / 50 MiB 限制。

本目录是可独立上传的 B站 Toy 源，仓库不声明该 Toy 已上传或已通过
B站审核。
