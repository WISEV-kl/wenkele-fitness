# 上传 GitHub + Vercel 托管 · 执行清单

> 本地已就绪：git 仓库已初始化、分支 `main`、首次提交 `1976bd0`、工作区干净、无硬编码密钥。
> **只差账号授权**——以下两个通道任选其一，授权后我可代为执行，或你照着手动做。

---

## 通道 A：在 WorkBuddy 里连接 GitHub（推荐，最省事）

1. 点左下角「+」→ 连接器 → 搜索 **GitHub** → 连接并授权
2. 回来告诉我「连好了」，我执行：建仓库 → 关联 remote → push
3. 之后 Vercel 仍需你在网页上导入一次（见步骤三）

## 通道 B：你手动推（不依赖任何连接器）

### 1. 在 GitHub 网页建空仓库
- 仓库名：`wenkele-fitness`
- 可见性：Public（Vercel 免费版对私有仓库也可，但 Public 更省事）
- **不要**勾选 Add README / .gitignore / license（本地已有，避免冲突）

### 2. 本地执行（把 `<你的用户名>` 换成实际值）

```bash
cd C:/Users/86195/WorkBuddy/2026-08-19-16-54-59/fitness-coach

git remote add origin https://github.com/<你的用户名>/wenkele-fitness.git
git push -u origin main
```

若提示认证：Windows 会弹出 GitHub 登录窗，或用 Personal Access Token 代替密码。
（Token 在 GitHub → Settings → Developer settings → Personal access tokens → 勾 `repo`）

若 remote 已存在但地址不对：
```bash
git remote set-url origin https://github.com/<你的用户名>/wenkele-fitness.git
```

### 3. 推送后自查
```bash
git remote -v          # 应显示 origin → 你的仓库
git log --oneline -1   # 1976bd0
```

---

## 步骤三：Vercel 导入（约 2 分钟，纯网页操作）

1. 打开 https://vercel.com/new ，用 **GitHub 账号登录**（这样能直接读仓库）
2. 「Import Git Repository」→ 选 `wenkele-fitness` → Import
3. 项目配置**保持默认即可**，确认三点：

| 项 | 值 | 原因 |
|----|----|------|
| Framework Preset | **Other** | 纯静态站，无构建步骤 |
| Root Directory | `./` | 文件都在仓库根 |
| Build / Output | 留空 | 不需要 build，`vercel.json` 已就位 |

4. 点 **Deploy**，约 30 秒后拿到永久地址 `https://wenkele-fitness.vercel.app`（或你自定义的名字）
5. 之后每次 `git push`，Vercel **自动重新部署**

---

## 部署后验证清单

访问 Vercel 给的地址，逐项确认：

- [ ] `/` 打开是门面页：全屏视频背景、Geist 字体、liquid-glass 导航
- [ ] 点导航「训练方案」/ Hero「开始测评」→ 跳到 `/app.html` 并定位到表单
- [ ] 走完 4 步表单能生成方案，训练/营养/恢复三个板块完整
- [ ] 移动端（手机浏览器）：汉堡菜单能展开，CTA 可点
- [ ] 浏览器控制台无 404（视频/字体/图标来自外部 CDN，需联网）

---

## 已知约束（如实记录）

- **Supabase 未配置**：`db.js` 里 `SUPABASE_CONFIG` 仍是占位符，方案保存走本地兜底。
  填 Key 前功能可用；填 Key 后才能跨设备同步（建表 SQL 在 `db.js` 头部注释）。
- **分享链接带 sharecode**：WorkBuddy 站点通道靠 Cookie 会话鉴权，需从带 `?sharecode=` 的入口进入。
  **Vercel 上不存在此限制**，标准静态托管直接可访问。
- **背景视频来自第三方 CloudFront CDN**：若对方删除资源，门面会退化为纯色背景（有 `.bg-shade` 兜底，文字仍可读）。
  长期稳妥做法：把 mp4 下载进仓库（5.7MB），改 `index.html` 的 `src` 为本地路径。

---

## 当前线上预览地址（Vercel 上线前的过渡）

https://d7816fb82fa146648c81b449025496b9.app.workbuddy.link/?sharecode=LYXM5YZHNX
