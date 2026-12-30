/**
 * dsh-memvault — Host 骨架插件（含一个最小可见功能）。
 *
 * 目的：验证 DSH 插件的加载链路能跑通，并验证工具注册链路可见、可调用。
 * 这里注册一个只返回插件自身状态的工具，不实现任何记忆逻辑、不注入上下文、不读写存储。
 */

/** 插件名，供日志与诊断引用。 */
export const name = 'memvault';

/** 需要 ctx.tools 来注册工具。 */
export const inject = ['tools'];

/** 暴露给模型的最小工具名。 */
const STATUS_TOOL = 'memory_status';

/** 插件的当前状态描述，工具原样返回，便于确认调用链路。 */
const STATUS_TEXT = 'skeleton: loaded, tools registered, no memory features yet';

/**
 * 插件入口。config 为 cordis.patch.yml 中该行声明的 config。
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {Record<string, unknown>} config
 */
export function apply(ctx, config) {
  const log = ctx.logger(name);
  log.info('loaded (skeleton, status tool registered)');

  const disposers = [
    // 注册一个最小可见工具：只回传插件状态，证明 tools 注册链路可用。
    ctx.tools.register({
      name: STATUS_TOOL,
      description:
        'Report the state of the memory plugin skeleton. Returns whether it is loaded and whether any memory features are active. Use it to confirm the plugin is installed and callable.',
      parameters: {},
      output: {
        schema: {
          type: 'object',
          additionalProperties: false,
          required: ['plugin', 'status', 'features'],
          properties: {
            plugin: { type: 'string' },
            status: { type: 'string' },
            features: { type: 'array', items: { type: 'string' } },
          },
        },
        render: (_args, value) => [
          {
            type: 'text',
            text: `${value.plugin} — ${value.status}`,
          },
        ],
      },
      async execute() {
        return {
          plugin: name,
          status: STATUS_TEXT,
          features: [],
        };
      },
    }),
  ];

  return () => disposers.forEach((dispose) => dispose());
}
