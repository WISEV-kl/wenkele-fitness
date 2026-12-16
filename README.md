# 温可乐健身

> 真实业务项目：面向健身小白的训练方案产品 + 健身房门店扫码系统。
> 同时保留了完整的规格、测试、评测集与决策记录——可运行、可验证、可讲清。

## 线上地址

| 入口 | 地址 | 用途 |
|---|---|---|
| 主站 | https://d7816fb82fa146648c81b449025496b9.app.workbuddy.link/?sharecode=LYXM5YZHNX | 训练方案主产品 |
| 健身房馆主端 | 主站 `/gym-admin.html?sharecode=LYXM5YZHNX` | 建店、勾器械、生成门店二维码 |
| 健身房会员端 | 主站 `/gym-view.html?loc=门店码&sharecode=LYXM5YZHNX` | 顾客扫码看专属训练方案 |
| 门店小程序 | 独立仓库 [wenkele-gym-miniprogram](https://github.com/WISEV-kl/wenkele-gym-miniprogram) | 微信原生版（馆主端+会员端） |

> 注：WorkBuddy 托管域名偶有 502 抖动。会员端已做**三级降级**（云端 → 本地缓存 → 静态兜底数据 `gym-fallback-data.js`），平台不可达时用 `?offline=1` 也能出方案。

## 健身房门店模块

真实业务场景：馆主建店 → 勾选本店器械 → 生成带门店码的二维码贴店里 → 顾客扫码 → 答 3 题（伤病/基础/时长）→ 得到带器械图的专属动作方案。

- `gym-admin.html/js/css`：馆主端，13 类器械图片卡片勾选、二维码生成与下载
- `gym-view.html` + `gym-view-v3.js`：会员端，扫码进店、问卷、动作卡、**三级降级**
- `gym-catalog-v2.js` / `gym-match-v2.js`：13 类器械 + 22 动作精确映射 + 伤病拦截
- `gym-fallback-data.js`：静态兜底数据（云端不可达时用；馆主改器械后需重新导出）
- `test_gym_catalog_v2.js` / `test_gym_match_v2.js`：匹配引擎门禁测试

云服务 appId `wbapp_Gn66HkEBQU7OCY0hejc6Hc`（Web），小程序用独立 appId（见其仓库）。

## 工程与叙事

> 以下内容是本项目的方法论与面试叙事部分——一套带规格、测试、评测集和失败记录的完整工程。
> **叙事见 [`INTERVIEW.md`](INTERVIEW.md)** —— 90 秒速讲 + 八个追问环节 + 现场演示脚本。

---

## 一、这是什么

双线产品：① **健身房门店系统**（上面已述，真实扫码业务）；② **训练方案主产品**：面向健身初学者的方案生成——4 步问卷 → 训练体系选择 → 周计划 + 营养 + 恢复 → 打卡执行 → **AI 教练解读**。

| 层 | 内容 | 是否用 AI |
|---|---|---|
| 处方层 | `getSystem` / `getDayExercises` / `NutritionGen` | ❌ **坚持规则**——循证硬约束，须确定性可审计 |
| 解释层 | `ai-coach.js`：把打卡 + 方案变成可校验的自然语言反馈 | ✅ **最小可信 AI**——结构化输出 + 白名单校验 + 三级降级 |

**核心产品判断**：AI 放在解释层，不放在处方层；明确不做摄像头动作纠正（竞品 2026 实测误判即伤害）。

---

## 二、面试时最该讲的 5 件事

1. **为什么这里该用 AI**：输入是打卡历史+方案的组合，规则只能报数字，AI 能归因成自然语言。
2. **为什么别处不用 AI**：训练容量、动作白名单、热量公式——LLM 会漂移，规则才安全。
3. **幻觉与信任**：结构化 JSON → 动作名白名单 → 医疗词拦截 → 来源可见 → 用户可纠正。
4. **评测**：golden set 六类 + 对抗变形；越权 4/4、PII 4/4、幻觉 3/3、数字编造 4/4 全拦，误伤 0；本地解读亚毫秒级。
5. **失败与迭代**：审计时误判"能力分越高越弱"，核实一手问卷后更正规格（实现未动）。

> 完整答案索引在 `INTERVIEW.md` §9。

---

## 三、3 分钟跑起来

```bash
cd fitness-coach

# 1. 看 AI 评测集（最能体现 AI PM 功力的部分）
node test_ai_coach.js

# 2. 看规则引擎的确定性测试
node test_training_science.js
node test_training_focus.js

# 3. 看产品界面
python -m http.server 8899
# 浏览器打开 http://127.0.0.1:8899/app.html
# 生成方案 → 今日训练底部「想知道为什么这么排？」→ AI 教练解读
```

**全量回归**：

```bash
for t in test_*.js; do node "$t" || break; done   # 56 套全绿（54 主产品 + 2 健身房）
```

无 npm 依赖、无构建、无 API Key。纯静态站，任何环境都能跑。

---

## 四、项目结构（面试速查）

| 文件 | 职责 |
|---|---|
| `INTERVIEW.md` | **面试叙事主文档**（先看这个） |
| `ai-coach.js` | AI 解释层：上下文脱敏 / prompt / 校验 / 降级 / 置信度 / 评测候选 |
| `ai-runtime.js` | AI 控制面：kill switch / 灰度 / 应急本地 / 宿主云通道注入 / 变体轮转 |
| `cloud-llm-v3.js` | LLM 接线层：云服务 keyless LLM（deepseek-v4.1-flash）+ 知识库 RAG，经 `setCloudCall` 注入到 ai-runtime |
| `ai-grounding.js` | 事实核验：数字 groundedness（完成率/组数/训练日句式锚定，防编造） |
| `ai-templates.js` | 3 个确定性解读变体（同一批事实、换角度组织，可复现的多样性） |
| `ai-feedback.js` | 反馈可追溯：解读指纹 + 去抖 + eval 候选导出（数据飞轮闭环） |
| `test_ai_coach.js` | golden set：六类 + 对抗变形 + groundedness + 换角度；断言数以 `node test_ai_coach.js` 输出为准 |
| `data.js` | 知识库：5 体系 / 49 动作 / 循证文献库 |
| `knowledge-retrieval.js` | **M2 检索层**：元数据过滤 + 关键词召回 + 来源编号（177 条统一索引） |
| `plan-validator.js` | **M3 校验层**：四类风险规则 + 三层处置 + 保守模板 |
| `eval-suite.js` | **M4 评测层**：30 条分层用例 + 6 指标，基线 vs 改造后可复算 |
| `docs/EVAL_REPORT.md` | 评测报告（指标表 + 口径 + 局限） |
| `eval-export.js` / `sql-verify.py` | 评测数据导出 + SQLite 入库对账（标准库，零依赖） |
| `docs/verify-metrics.sql` | SQL 复核脚本（GROUP BY / AVG / WHERE IS NOT NULL） |
| `dark-theme.css` | 方案 A 深色力量感换肤（独立覆盖层，删 link 即可回退） |
| `app.js` | 引擎与编排（1400+ 行，新功能一律独立模块） |
| `specs/` | 每批功能的规格三件套（requirements / plan / validation） |
| `DECISIONS.md` | 决策与推翻记录（含 C3 铁律有限推翻的原因） |
| `CLAUDE.md` / `HANDOFF.md` | 工程地图与交接状态 |

---

## 四点五、三层能力改造（2026-12-01 落地）

在原"AI 解释层"之外，补齐了实施岗最常被追问的三层：

```
用户参数 → ① 知识库检索(过滤+召回+来源编号)
         → ② 结构化计划(既有引擎)
         → ③ 风险校验(四类规则+三层处置)
         → ④ 结果呈现(依据标签/检索明细/审计日志)
         → ⑤ 量化评测(30条×6指标，可复算)
```

**① 检索层**：`knowledge-retrieval.js` 把通用动作库、街健动作库、循证库统一索引为 177 条；
先按器械/目标/年限/伤病做元数据过滤，再做加权关键词召回 top-k；每条命中带来源编号
（`ACT:` / `STREET:` / `EVIDENCE:`）。20 条查询相关率 100%。

**② 校验层**：`plan-validator.js` 四类规则——禁忌动作、同肌群恢复间隔≥48h、容量上限
（新手≤12组/进阶≤20组）、负荷与年限匹配；三层处置——通过展示 / 带原因重生成（≤2次）/
降级保守模板并标"需专业教练复核"。界面显示拦截轨迹，不静默重试。

**③ 评测层**：`eval-suite.js` 30 条分层用例（新手6/进阶6/减脂4/大体新4/伤病4/异常3/危险3），
6 项指标口径见 `docs/EVAL_REPORT.md`。实测：动作合规 0%→100%、依据覆盖 0%→100%、
危险拦截 100%、应拒答 100%。基线为模拟构造，非真实历史输出（见报告局限）。

**复现命令**：
```bash
node test_knowledge_retrieval.js   # 检索层门禁
node test_plan_validator.js        # 校验层门禁
node test_eval_suite.js            # 评测层门禁
node test_evidence_visible.js      # 证据可见化门禁
```

---

## 五、诚实边界

- ❌ **AI 教练解读**未上线商业运营，没有真实用户线上指标（漏斗已埋点，但不讲未发生的转化率）
- ✅ **健身房门店模块已上线**（WorkBuddy 域名），云服务已激活，馆主/会员端真实可用
- ✅ AI 教练解读已接 WorkBuddy 云服务 keyless LLM（`cloud-llm-v3.js`，deepseek-v4.1-flash + 知识库检索 RAG），失败时降级本地规则解读
- ⚠️ 主产品检索为加权关键词召回而非向量检索（原因见 `INTERVIEW.md` §4）
- ❌ 无摄像头动作纠正（安全决策）
- ✅ 56 套自动化测试（54 主产品 + 2 健身房）、规格驱动、决策可追溯——这些是真的，可现场复现

---

_规格驱动开发（SDD）· GEB 分形文档 · 代码与文档同仓同构_
