# Meteor Break

陨石打砖块。拖动挡板或按 A/D 移动，点击或按 Space 发射陨石；
清空当前轨道后点击进入下一波，分数保留，共 3 条生命。

## 操作

| 输入 | 动作 |
|---|---|
| 鼠标 / 触摸拖动 | 移动挡板 |
| A / D / 方向键 | 移动挡板 |
| 点击 / Space / ↑ / W | 发射陨石 |
| R | 重开 |

## 本地测试

```sh
moon test examples/meteor_break/game --target native
moon test examples/meteor_break/game --target wasm-gc
moon check examples/meteor_break/toy_wasm --target wasm-gc
```

## 打包与试玩

```sh
node examples/meteor_break/package-toy.mjs
cd artifacts/meteor-break-toy
python3 -m http.server 8080
```

打开 `http://127.0.0.1:8080/`。产物为
`artifacts/meteor-break-toy.zip`，打包脚本同时写入 size/hash 报告并
验证 B站 Toy 的目录与体积约束。

本目录是可独立上传的 B站 Toy 源，仓库不声明该 Toy 已上传或已通过
B站审核。
