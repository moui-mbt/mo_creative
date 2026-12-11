# Moon Snake

网格移动的月球贪吃蛇。收集补给会成长并加分，金补给价值更高；
撞墙或撞到自己后结束。转向输入会排队，快速连按也不会直接反向。

## 操作

| 输入 | 动作 |
|---|---|
| 方向键 / WASD | 转向 |
| 手机滑动 | 转向 |
| 点击 / Space / Enter | 游戏结束后重开 |
| R | 立即重开 |

## 本地测试

```sh
moon test examples/moon_snake/game --target native
moon test examples/moon_snake/game --target wasm-gc
moon check examples/moon_snake/toy_wasm --target wasm-gc
```

## 打包与试玩

```sh
node examples/moon_snake/package-toy.mjs
cd artifacts/moon-snake-toy
python3 -m http.server 8080
```

打开 `http://127.0.0.1:8080/`。产物为
`artifacts/moon-snake-toy.zip`，打包脚本同时写入 size/hash 报告并
验证 B站 Toy 的目录与体积约束。

本目录是可独立上传的 B站 Toy 源，仓库不声明该 Toy 已上传或已通过
B站审核。
