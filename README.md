# Tiny Planet Moto · Peace4Luv 88

[在线试玩](https://moto.peace4luv.com/) · [方形画面](https://moto.peace4luv.com/?square) · [MIT License](LICENSE)

A tiny red planet, a dirt bike and a looping stunt track. Built with Three.js and TypeScript. Hold **speedup** to accelerate and release to cruise.

骑上橘黑越野摩托，在红土星球上跑一圈，经过营地和池塘，钻进蝙蝠出没的岩洞，再从峡谷尽头的木跳台飞出去。默认循环演示，按底部正中的 speedup 或骑行键即可接管。游戏无声。

<p>
  <img width="24%" src="preview/planet.png" alt="红土星球和闭环赛道">
  <img width="24%" src="preview/cave.png" alt="车灯照亮前方的岩壁">
  <img width="24%" src="preview/moto.png" alt="越野摩托、黑橘赛车服和底部的 speedup 按钮">
  <img width="24%" src="preview/flip.png" alt="出峡谷后的后空翻">
</p>

## 运行

**离线游玩**　构建后双击 `dist/Tiny-Planet-Moto.html`，用支持 WebGL 2 的浏览器打开。这个单文件可以复制到别处离线使用。如果只有源码，先按下文安装依赖并运行 `npm run build`。

**从源码启动**　在本目录运行，测试环境为 Node.js 22.22.2 和 npm 10。

```sh
git clone https://github.com/Peace4Luv/tiny-planet-moto.git
cd tiny-planet-moto
npm ci
npm run dev
```

打开终端里 Vite 打印的 Local 地址。通常是 [自适应画面](http://localhost:5173/) 或 [方形画面](http://localhost:5173/?square)。如果端口已被占用，请使用终端显示的新端口。

| 命令 | 用途 |
| --- | --- |
| `npm test` | 检查曲线接缝、自动与手动多圈、接管、空翻落地与摔车、洞壁及跳台碰撞 |
| `npm run build` | 检查 TypeScript，生成 `dist/index.html`、`assets/` 和独立的 `dist/Tiny-Planet-Moto.html` |
| `npm run preview` | 本地预览构建后的网页 |

## 操作

| 输入 | 效果 |
| --- | --- |
| 底部正中 speedup | 鼠标或手指按住持续加速，逐渐接近最高车速。松开后自动回到低速巡航，轻点可短暂提速 |
| W / ↑ | 按住加速，松开回到低速巡航 |
| S / ↓ | 按住优先刹车并点亮尾灯。松开后恢复骑行 |
| A / ←、D / → | 在赛道内左右转向，松开后行驶中逐渐回正 |
| 空格 | 起跳。有速度时从木跳台边缘驶出也会起跳 |
| 腾空后再按一次空格、方向键或 WASD | 人车一起后空翻。落地前至少转过 0.88 圈才能成功，过晚会摔车并短暂减速 |
| 鼠标拖动 | 远景小幅调整角度。进洞前自动回到跟拍机位 |
| R | 回到起点，以低速巡航进入手动模式 |
| M | 重新从头循环演示 |
| P | 暂停或继续 |
| Q | 自适应窗口与 1∶1 方形画面切换 |
| G | 调试用。切换滚动星球与固定星球，后者用远景观察车手绕球运动，背面会被星球遮住 |

屏幕上的 speedup 按钮不会触发空翻。转向、起跳和手动翻转仍用键盘。第一次试空翻时，先按 W 提速，再轻按两次空格。第二次应在刚离地时按下，持续按住同一个键不会重复触发。出洞后的大跳台腾空时间最长。

## 演示和视角

自动演示以低速行驶，每圈约 30 秒。开场看整颗星球，第 7 秒左右转阴，第 8 至 11 秒推近到车手背后。约第 11 秒进入岩洞，车灯照亮土路、岩壁和蝙蝠。第 20 秒左右冲出洞口，第 23 秒跃出木跳台做后空翻，约第 27.5 秒回到完整星球。手动时光照和机位由骑行位置驱动，停车后不会自行切场。

本地开发地址支持在浏览器控制台用 `bmx.seek(12.1)` 暂停查看洞内，用 `bmx.seek(23.55)` 查看翻转，用 `bmx.play()` 继续。可在网址后加 `?orbit` 启动固定星球调试视角。

## 实现与可替换素材

本项目使用 Vite、TypeScript 与 Three.js。所有物体都是程序生成的原型模型。运行时不请求网络模型、图片、字体、音乐或视频。上面的四张图是浏览器实机截图。

| 文件 | 职责 |
| --- | --- |
| `src/track.ts`、`src/terrain.ts` | 半径 10.5 的球面、周期样条、土坡和压实车辙、四组木板跳台。几何与碰撞共用同一高度函数 |
| `src/ride.ts` | 120 Hz 固定物理步长、球心引力、切向动量、横向限位、起跳、着地、侧倾和摔车 |
| `src/rider.ts`、`src/parts.ts` | 黑橘拼色连体赛车服、全盔、护肩、手套和越野靴。手脚通过双骨骼求解跟随车把和固定脚踏 |
| `src/motorcycle.ts` | 越野摩托、轮胎、前叉、摇臂、引擎、排气管、前灯挂点和刹车灯。轮胎按里程转动，落地时悬挂压缩 |
| `src/controls.ts` | 屏幕按键的点击、长按、多点触控与取消处理 |
| `src/scenery.ts`、`src/dust.ts` | 实例化阔叶树、棕榈、蕨草、石块、水塘、木栈道、帐篷、白色方盒、营火和车轮扬起的碎土 |
| `src/cave.ts`、`src/sky.ts` | 岩洞、峡谷、振翅蝙蝠、程序云层与螺旋桨飞机 |
| `src/camera.ts`、`src/main.ts` | 远景、跟拍和侧拍切换，输入、灯光、阴影、地面滚动和画面尺寸 |

替换车手模型时保留 `createRider()` 返回的 `root`、`lamp`、`update` 接口。以两轮之间的地面为原点，+Y 朝上，−Z 朝前，+X 朝右。摆放景物时用 `frame(t, x)` 取得位置和朝向，挂在 `planet` 下，随地表一起旋转。

## 原型范围

基于文字描述安排镜头和造型，未使用参考视频逐帧标定。转弯带有赛道引导，玩家能调整横向路线和速度。山洞碰撞按通道宽度限位，木台侧面有单独碰撞。起跳按径向和切向运动模拟，翻转由按键触发，摔倒使用姿态动画。植被、车手和岩壁仍是可替换的程序模型，细节与真实越野摩托车手动作会有差异。

## 静态部署

运行 `npm run build` 后，把 `dist/Tiny-Planet-Moto.html` 复制为静态站点的 `index.html` 即可。它内含游戏脚本和 Three.js 许可声明。如果使用 Cloudflare Pages，可在创建自己的 Pages 项目后运行以下命令，把 `your-project-name` 替换为自己的项目名。

```sh
mkdir -p dist/site
cp dist/Tiny-Planet-Moto.html dist/site/index.html
npx wrangler@4 pages deploy dist/site --project-name your-project-name --branch main
```

## 许可

本项目采用 [MIT 许可证](LICENSE)。第三方依赖保留各自的许可证，运行时使用的 [Three.js](https://github.com/mrdoob/three.js/blob/dev/LICENSE) 同样采用 MIT 许可证。
