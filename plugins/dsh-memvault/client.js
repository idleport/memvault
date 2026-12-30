/**
 * dsh-memvault — Client 半边。
 *
 * 在侧边栏底部（Settings 旁）贡献一个「记忆」入口，点击后调用宿主的
 * pluginNavigation.openBundle 打开本插件自己的详情页。不自绘页面、
 * 不 portal 到 document.body，完全复用宿主的插件详情页框架。
 *
 * 文案走本地化：用 ctx.locale.bind 拿到翻译函数，用 ctx.effect 注册字典，
 * 卸载时自动清理，符合插件 UI 规范。
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-memvault',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const NS = 'dsh-memvault';

    /** 本地化字典：en 为回退，zh 为用户语言。 */
    const DICTS = {
      en: { label: 'Memory', open: 'Open memory plugin' },
      zh: { label: '记忆', open: '打开记忆插件' },
    };

    /** 图标：与插件 icon.svg 一致的剪影，用 currentColor 跟随主题。 */
    function MemoryGlyph() {
      return h(
        'svg',
        { viewBox: '0 0 36 36', width: 22, height: 22, 'aria-hidden': true },
        h('rect', { x: 3, y: 7, width: 24, height: 22, rx: 5, fill: 'currentColor' }),
        h('circle', { cx: 15, cy: 18, r: 2.6, fill: '#ffffff' }),
        h('path', {
          d: 'M15 21.4 L15 26.2 M15 23.8 L18 25.6',
          stroke: '#ffffff',
          strokeWidth: 2,
          strokeLinecap: 'round',
          fill: 'none',
        }),
        h('rect', { x: 22, y: 13, width: 11, height: 3.2, rx: 1.6, fill: '#ffffff' }),
      );
    }

    /** 侧边栏底部入口：带图标的按钮，点击打开插件详情页。 */
    function MemoryFooterEntry({ t, onOpen }) {
      return h(
        'button',
        {
          type: 'button',
          className: 'ms-footer-entry',
          title: t('open'),
          'aria-label': t('open'),
          onClick: onOpen,
          style: {
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '6px 10px',
            border: 0,
            borderRadius: 'var(--dsw-radius-md)',
            background: 'transparent',
            color: 'var(--dsw-alias-label-secondary, currentColor)',
            font: 'inherit',
            fontSize: 13,
            cursor: 'pointer',
          },
        },
        h('span', { className: 'ms-footer-entry__icon', style: { display: 'inline-flex' } },
          h(MemoryGlyph)),
        h('span', { className: 'ms-footer-entry__label' }, t('label')),
      );
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        // 翻译函数：绑定本插件的命名空间。
        const t = ctx.locale.bind(NS);

        // 注册本地化字典，作为 effect 在插件卸载时自动清理。
        const unregister = ctx.effect(() => ctx.locale.register(NS, DICTS), `${NS}: dictionaries`);

        // 点击入口：打开本插件自己的详情页。pluginNavigation 由宿主提供，
        // 缺失时安全降级（不抛错），避免在没有该服务的 profile 上崩溃。
        const open = () => {
          ctx.get('pluginNavigation')?.openBundle?.('@local/dsh-memvault');
        };

        ctx.slots.inject('sidebar.footer.action', () =>
          ctx.slots.register({
            name: 'sidebar.footer.action',
            id: 'dsh-memvault-footer',
            order: 10,
            locale: NS,
            inject: () => ({ t, onOpen: open }),
          }, MemoryFooterEntry),
        );

        // 返回清理：注销本地化字典。
        return unregister;
      },
    };
  },
});
