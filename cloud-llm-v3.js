/**
 * [INPUT]: WenKeleAI.buildPrompt 输出 + WenKeleRetrieval 命中片段
 * [OUTPUT]: 注入 WenKeleAIRuntime.setCloudCall；真实 keyless 模型调用（RAG 完整闭环）
 * [POS]: 基础设施适配层；不改 ai-coach.js 校验逻辑、不改 data.js、不改 retrieval.js
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 官方云服务 publicConfig（publishableKey 无权限、endpoint 为应用发布域名，均非密钥）：
 * 来源：workbuddy_cloud_service activate 返回，非硬猜。
 */

const WenKeleCloudLLM = {
  VERSION: '2026-12-15',
  MODEL: 'deepseek-v4.1-flash',
  CONFIG: {
    endpoint: 'https://wenkele-retrieval.app.workbuddy.host',
    publishableKey: 'wbpk_Gn66HkEBQU7OCY0hejc6Hc_ji4huPM2NUbjgUXfaCn4V8pkda3gz38k'
  },
  client: null,
  loggedOut: false,

  // 初始化 SDK（CDN 全局 WorkBuddyCloud）
  init() {
    if (this.client) return true;
    if (typeof WorkBuddyCloud === 'undefined' || !WorkBuddyCloud.createWorkBuddyCloud) {
      console.warn('[cloud-llm] SDK 未加载，降级本地');
      return false;
    }
    this.client = WorkBuddyCloud.createWorkBuddyCloud({
      endpoint: this.CONFIG.endpoint,
      publishableKey: this.CONFIG.publishableKey
    });
    return true;
  },

  // 检索结果拼进 prompt（RAG 的 Augment 步骤）
  augmentPrompt(originalPrompt) {
    if (typeof WenKeleRetrieval === 'undefined') return originalPrompt;
    // 从当前结果区取参数（只读）；失败则不带依据，仍可生成
    let params = { goal:'增肌', equipment:'徒手', years:1, injuries:[] };
    try {
      const f = (typeof FitnessApp !== 'undefined' && FitnessApp.state && FitnessApp.state.form) || {};
      params = {
        goal: f.goal || f.bodyGoal || '增肌',
        equipment: f.scenario || '徒手',
        years: f.years || (f.experience === 'beginner' ? 0 : 1),
        injuries: f.injuries || []
      };
    } catch (e) {}
    const r = WenKeleRetrieval.retrieve(params, String(params.goal || '') + ' 训练', 5);
    const evidence = r.empty
      ? '知识库检索结果：空。规则：不得引用任何未提供的动作或数字；若无法回答，observation 写"依据不足，建议咨询教练"。'
      : '知识库检索结果（仅可引用以下来源编号与内容）：\n' +
        r.hits.map(h => '- [' + h.id + '] ' + h.title + '：' + h.snippet).join('\n');
    return originalPrompt + '\n\n---\n' + evidence + '\n---\n输出仍为严格 JSON（observation/reason/adjustment）。';
  },

  // 调模型，收集 SSE chunks 拼成字符串（官方 SDK 只支持 stream:true）
  async call(originalPrompt) {
    if (!this.init()) throw new Error('SDK_UNAVAILABLE');

    const system = '你是严谨的健身教练助手。只能使用提供的知识与数据，禁止编造动作、数字或医疗建议。输出严格的 JSON，仅含 observation / reason / adjustment 三个字符串字段，每段不超过 60 字。';
    const userPrompt = this.augmentPrompt(originalPrompt);

    let text = '';
    try {
      for await (const chunk of this.client.llm.chat.completions.create({
        model: this.MODEL,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: userPrompt }
        ],
        stream: true,
        stream_options: { include_usage: true }
      })) {
        const delta = chunk.choices && chunk.choices[0] && chunk.choices[0].delta;
        if (delta && delta.content) text += delta.content;
      }
    } catch (e) {
      const code = e && e.error && e.error.code ? e.error.code : '';
      if (code === 'login_required') {
        this.loggedOut = true;
        throw new Error('LOGIN_REQUIRED');
      }
      if (code === 'capability_disabled') throw new Error('LLM_DISABLED');
      throw new Error('LLM_ERROR:' + code);
    }
    if (!text.trim()) throw new Error('LLM_EMPTY');
    return text;
  },

  // 注入到 AI 运行时；未登录提示不伪装成"模型坏了"
  install() {
    if (typeof WenKeleAIRuntime === 'undefined' || !WenKeleAIRuntime.setCloudCall) {
      console.warn('[cloud-llm] AI 运行时不存在，跳过注入');
      return false;
    }
    const self = this;
    WenKeleAIRuntime.setCloudCall(function (prompt) {
      return self.call(prompt);
    });
    return true;
  }
};

if (typeof module !== 'undefined' && module.exports) module.exports = WenKeleCloudLLM;
