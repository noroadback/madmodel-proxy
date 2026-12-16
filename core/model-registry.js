// 模型列表和能力快照；请求始终使用客户端指定的模型名。
'use strict';

function createModelRegistry(config) {
  let current = Object.freeze([Object.freeze({
    id: config.model, ok: null, reason: null, ms: null, meta: null,
  })]);
  return {
    publish(results) {
      if (!Array.isArray(results) || !results.length) return;
      current = Object.freeze(results.map(r => Object.freeze({
        ...r,
        meta: r.meta ? Object.freeze({
          ...r.meta,
          ...(Array.isArray(r.meta.effortOptions)
            ? { effortOptions: Object.freeze([...r.meta.effortOptions]) } : {}),
        }) : null,
      })));
    },
    snapshot() { return current; },
    available() {
      const confirmed = current.filter(m => m.ok === true);
      if (confirmed.length) return confirmed;
      // 暂时无法探测时保留可手动尝试的条目；已确认不存在的模型不再推荐。
      return current.filter(m => m.reason !== 'not-found');
    },
  };
}
// 列表与请求使用相同的有效能力；缺失字段回退，显式 null 保留。
function getModelMeta(config, registry, model) {
  const fallback = config.thinkingFallback;
  const base = fallback && Object.hasOwn(fallback, model) ? fallback[model] : null;
  let remote;
  try { remote = registry?.snapshot().find(m => m.id === model)?.meta; } catch { /* 使用本地回退 */ }
  if (!base && !remote) return null;
  const effective = { ...base, ...Object.fromEntries(Object.entries(remote || {}).filter(([, value]) => value !== undefined)) };
  // GLM 的空表不列出可接受的显式档位；保留本地实测列表。
  if (base?.explicitEffortOnly && Array.isArray(remote?.effortOptions) && remote.effortOptions.length === 0) {
    effective.effortOptions = base.effortOptions;
  }
  return effective;
}

module.exports = { createModelRegistry, getModelMeta };
