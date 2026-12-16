/**
 * [INPUT]: 主项目 publicConfig（endpoint + publishableKey，来自云服务 wbapp_Gn66 的公开配置）
 * [OUTPUT]: 把 WorkBuddy 云服务 keyless LLM 注册为 AI 教练解读的云端通道（window.WenKeleCloudLLM）
 * [POS]: 宿主接线层——把"可插拔注入契约"接成真实模型调用
 * [PROTOCOL]:
 *   1. 用页面已加载的全局 WorkBuddyCloud（workbuddy-cloud-sdk-v3.js）创建 client
 *   2. 调用 cloud.llm.chat.completions.create({model, messages, stream:true})，收集 SSE 文本
 *   3. 注册到 WenKeleAIRuntime.setCloudCall(fn)；fn(prompt) -> Promise<string JSON>
 *   4. 不存任何 API Key；鉴权走 SDK 的 keyless 通道（publishableKey 是公开配置非密钥）
 *   5. 失败/超时静默降级——ai-coach 的 settle() 会回退本地规则解读，不打断用户
 */
(function () {
  'use strict';

  var MODEL = 'hy4flash-free'; // 免费模型（x0.00 credits），appId 已启用
  var TIMEOUT_MS = 12000;

  // publicConfig（wbapp_Gn66，2026-12-16 从 activate reuse 获取）
  // endpoint 必须是这个值——云服务端按 exact Origin 匹配，换成别的域名会 401
  var CONFIG = {
    endpoint: 'https://wenkele-retrieval.app.workbuddy.host',
    publishableKey: 'wbpk_Gn66HkEBQU7OCY0hejc6Hc_ji4huPM2NUbjgUXfaCn4V8pkda3gz38k'
  };

  var SYSTEM_PROMPT = '你是健身教练助手。只输出严格的 JSON 对象，仅含 observation / reason / adjustment 三个字符串字段，每段不超过60字。只引用用户提供的数据与动作名，禁止编造动作或数字，不做医疗诊断，不承诺效果。不要输出 JSON 以外的任何文字。';

  var cloud = null;
  var clientError = null;

  function initClient() {
    if (cloud) return true;
    if (clientError) return false;
    try {
      if (typeof WorkBuddyCloud === 'undefined' || !WorkBuddyCloud.createWorkBuddyCloud) {
        throw new Error('WorkBuddyCloud SDK 未加载');
      }
      cloud = WorkBuddyCloud.createWorkBuddyCloud({
        endpoint: CONFIG.endpoint,
        publishableKey: CONFIG.publishableKey
      });
      return !!cloud && !!cloud.llm;
    } catch (e) {
      clientError = e;
      return false;
    }
  }

  // prompt 是 ai-coach.buildPrompt() 生成的完整指令串（已含规则+数据），作为 user message
  function callModel(prompt) {
    if (!initClient()) return Promise.reject(clientError || new Error('LLM client 不可用'));
    var messages = [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: String(prompt || '') }
    ];
    return new Promise(function (resolve, reject) {
      var done = false;
      var timer = setTimeout(function () {
        if (done) return;
        done = true;
        reject(new Error('LLM 超时'));
      }, TIMEOUT_MS);
      var text = '';
      try {
        var stream = cloud.llm.chat.completions.create({
          model: MODEL,
          messages: messages,
          stream: true
        });
        // SDK 流式返回 async iterable
        (async function () {
          try {
            for await (var chunk of stream) {
              var delta = '';
              if (chunk && typeof chunk === 'object') {
                var choices = chunk.choices;
                if (Array.isArray(choices) && choices.length) {
                  var c = choices[0];
                  delta = (c.delta && (c.delta.content || c.delta.text)) || c.text || '';
                } else if (typeof chunk.content === 'string') {
                  delta = chunk.content;
                }
              } else if (typeof chunk === 'string') {
                delta = chunk;
              }
              text += delta;
            }
            if (done) return;
            done = true;
            clearTimeout(timer);
            resolve(text);
          } catch (e2) {
            if (done) return;
            done = true;
            clearTimeout(timer);
            reject(e2);
          }
        })();
      } catch (e3) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        reject(e3);
      }
    });
  }

  function register() {
    if (typeof WenKeleAIRuntime === 'undefined' || !WenKeleAIRuntime.setCloudCall) return false;
    WenKeleAIRuntime.setCloudCall(callModel);
    return true;
  }

  window.WenKeleCloudLLM = {
    init: initClient,
    call: callModel,
    register: register,
    model: MODEL
  };

  // 自动注册（本脚本在 ai-runtime.js 之后加载即可）
  register();
})();
