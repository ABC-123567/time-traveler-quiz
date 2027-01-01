# 时间旅人性格测试

一个《神秘博士》人物主题的趣味性格测试网站。

## 功能

- 20 道单选题
- 18 位角色匹配
- 前 5 名匹配度排行
- 四维雷达图
- 人物图鉴与详情弹窗
- 结果复制
- Canvas 分享海报下载
- 本地答题进度自动保存

## 本地运行

在项目目录中执行：

```bash
python3 -m http.server 8000
```

然后打开：

```text
http://localhost:8000
```

也可以直接双击 `index.html`，但推荐使用本地服务器，以避免浏览器对本地脚本的限制。

## 部署

将整个 `doctor-quiz` 文件夹上传到任意静态网站托管平台即可，例如 GitHub Pages、Netlify、Vercel、Cloudflare Pages 或普通 Web 服务器。

## 文件结构

```text
doctor-quiz/
├── index.html
├── styles.css
├── data.js
├── app.js
└── README.md
```

## 说明

本项目仅用于娱乐和自我探索，不代表官方心理测评，也不构成心理诊断。
