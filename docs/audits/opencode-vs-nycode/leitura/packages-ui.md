# Leitura integral: packages-ui

OpenCode `fc31a485`. 155/155 arquivos de produção lidos linha a linha e conferidos (número de linhas e selo contra o arquivo real; `../verificacoes.md`, V6). Termos vetados pelo `residuo` aparecem como p·i. Os trechos e textos dos candidatos são dos workers (faixas de linha estimadas, a ferramenta de leitura não numera); o veredito é da auditoria (`../leitura.md`, camada 5).

## Candidatos (6)

| Trecho | Mecanismo (worker) | Veredito |
|---|---|---|
| `packages/ui/src/forms/typeahead/machine.ts:1-1` | \[L,C\] TYPEAHEAD\_REQUEST\_TIMEOUT\_MS = 15000: pedido de busca expira e a tentativa antiga é descartada pelo número de tentativa. Linha exata. | C (R22, camada 2): componentes de UI |
| `packages/ui/src/forms/typeahead/machine.ts:192-225` | \[C,L\] changeInput: consulta vazia ou em cache responde na hora; consulta digitada espera delayMs (debounce); linhas filtradas ficam marcadas como stale enquanto a busca está pendente, e ampliar a busca espera a resposta. Linhas aproximadas (contagem manual). | C (R22, camada 2): componentes de UI |
| `packages/ui/src/overlays/mcp-sign-in/machine.ts:1-6` | \[X\] MCP\_SIGN\_IN\_POLL\_MS = 1000 e MCP\_SIGN\_IN\_SYNC\_TIMEOUT\_MS = 30000; erro de rede no poll não encerra a tentativa, o poll continua até o prazo. Linhas aproximadas. | C (R22, camada 2): componentes de UI |
| `packages/ui/src/overlays/mcp-sign-in/machine.ts:140-152` | \[X,S\] prazo da tentativa (waiting.timed-out) cancela a tentativa no servidor (cancel), exceto quando um redirect colado já foi aceito, para não derrubar um login prestes a concluir. Linhas aproximadas. | C (R22, camada 2): componentes de UI |
| `packages/ui/src/overlays/mcp-sign-in/machine.ts:35-61` | \[X,S\] estado do sign-in com números de tentativa (issued, pollAttempt, submitAttempt, syncAttempt); resultado de poll, submit ou sync com tentativa antiga é descartado. Linhas aproximadas (contagem manual). | C (R22, camada 2): componentes de UI |
| `packages/ui/src/overlays/mcp-sign-in/mcp-sign-in.ts:30-70` | \[X,S\] driver aborta AbortController do poll e do submit anteriores antes de nova chamada, e ignora respostas de requisições abortadas. Linhas aproximadas. | C (R22, camada 2): componentes de UI |

## Arquivos

| arquivo | linhas | selo | papel | cat | cand |
|---|---:|---|---|---|---|
| `packages/ui/script/build-oc2-v2-overrides.ts` | 38 | `}` | Script de tokens do tema | U | N |
| `packages/ui/script/generate-spinner.ts` | 121 | `}` | Gera frames APNG do spinner | U | N |
| `packages/ui/script/pack.ts` | 5 | `await pack(path.resolve(import.meta.dir,` | Script de empacotamento | U | N |
| `packages/ui/script/tailwind.ts` | 24 | `await Bun.file(import.meta.dir + "/../sr` | Script de cores Tailwind | U | N |
| `packages/ui/src/actions/button/button.tsx` | 56 | `}` | Botão nativo com variantes | U | N |
| `packages/ui/src/actions/icon-button/icon-button.tsx` | 46 | `}` | Botão de ícone nativo | U | N |
| `packages/ui/src/actions/split-button/split-button.tsx` | 51 | `}` | Botão dividido com ação e menu | U | N |
| `packages/ui/src/components/animated-number-machine.ts` | 214 | `}` | Máquina do número animado | U | N |
| `packages/ui/src/components/animated-number.tsx` | 202 | `}` | Número animado com dígitos em fita | U | N |
| `packages/ui/src/components/app-icon.tsx` | 89 | `}` | Ícone de aplicativo com tema claro/escuro | U | N |
| `packages/ui/src/components/app-icons/types.ts` | 22 | `export type IconName = (typeof iconNames` | Lista gerada de nomes de ícones de app | U | N |
| `packages/ui/src/components/card.tsx` | 145 | `}` | Cartão com variantes e título | U | N |
| `packages/ui/src/components/collapsible.tsx` | 62 | `})` | Colapsável sem animação de conteúdo, para evitar layout por item | U | N |
| `packages/ui/src/components/context-menu.tsx` | 342 | `})` | Reexporta menu de contexto sobre Kobalte | U | N |
| `packages/ui/src/components/diagram-preview.tsx` | 332 | `}` | Prévia ampliada de diagrama SVG | U | N |
| `packages/ui/src/components/dock-surface.tsx` | 40 | `}` | Superfícies de dock | U | N |
| `packages/ui/src/components/document-surface.tsx` | 6 | `}` | Superfície de documento | U | N |
| `packages/ui/src/components/error-details.tsx` | 13 | `}` | Bloco de erro selecionável | U | N |
| `packages/ui/src/components/favicon.tsx` | 13 | `}` | Tags de favicon e manifest | U | N |
| `packages/ui/src/components/file-icon-machine.ts` | 78 | `}` | Máquina de símbolos de ícone de arquivo | U | N |
| `packages/ui/src/components/file-icon.tsx` | 186 | `}` | Ícone de arquivo com sprite carregado sob demanda | U | N |
| `packages/ui/src/components/file-icons/choose-icon-name.ts` | 574 | `}` | Mapa de nome de arquivo para ícone | U | N |
| `packages/ui/src/components/file-icons/types.ts` | 1095 | `export type IconName = (typeof iconNames` | Lista gerada de nomes de ícones de arquivo | U | N |
| `packages/ui/src/components/font.tsx` | 1 | `export const Font = () => null` | Componente de fonte vazio | U | N |
| `packages/ui/src/components/hover-card.tsx` | 32 | `}` | Cartão de hover sobre Kobalte | U | N |
| `packages/ui/src/components/image-flight-machine.ts` | 247 | `}` | Máquina do voo da imagem de prévia | U | N |
| `packages/ui/src/components/image-flight.ts` | 161 | `}` | Geometria do voo da imagem de prévia | U | N |
| `packages/ui/src/components/image-preview.tsx` | 908 | `}` | Prévia de imagem e vídeo em tela cheia | U | N |
| `packages/ui/src/components/image-zoom-machine.ts` | 191 | `}` | Máquina de zoom e arrasto da prévia | U | N |
| `packages/ui/src/components/image-zoom.ts` | 124 | `}` | Matemática de zoom e pan da prévia | U | N |
| `packages/ui/src/components/list.tsx` | 322 | `}` | Lista filtrada com busca e grupos | U | N |
| `packages/ui/src/components/logo.tsx` | 62 | `}` | SVGs do logotipo | U | N |
| `packages/ui/src/components/menu-scroll.tsx` | 202 | `}` | Scroll de menu com polegar desenhado | U | N |
| `packages/ui/src/components/motion-spring.tsx` | 65 | `}` | Hook de mola para animar valores de UI | U | N |
| `packages/ui/src/components/popover-machine.ts` | 198 | `}` | Máquina de estado de popover e pilha de Escape | U | N |
| `packages/ui/src/components/popover.tsx` | 234 | `}` | Componente popover sobre Kobalte | U | N |
| `packages/ui/src/components/preview-controls.tsx` | 53 | `}` | Controles de zoom da prévia | U | N |
| `packages/ui/src/components/progress.tsx` | 39 | `}` | Barra de progresso sobre Kobalte | U | N |
| `packages/ui/src/components/provider-icon.tsx` | 31 | `}` | Ícone de provedor com fallback sintético | U | N |
| `packages/ui/src/components/provider-icons/types.ts` | 111 | `export type IconName = (typeof iconNames` | Lista gerada de nomes de ícones de provedor | U | N |
| `packages/ui/src/components/resize-handle-machine.ts` | 174 | `}` | Máquina de estado do redimensionamento | U | N |
| `packages/ui/src/components/resize-handle.tsx` | 164 | `}` | Alça de redimensionamento sobre a máquina | U | N |
| `packages/ui/src/components/rolling-number.tsx` | 135 | `}` | Número animado com dígitos rolando | U | N |
| `packages/ui/src/components/scroll-view-machine.ts` | 244 | `}` | Máquina do polegar de scroll | U | N |
| `packages/ui/src/components/scroll-view.tsx` | 653 | `}` | Container de scroll com polegar desenhado | U | N |
| `packages/ui/src/components/spinner-radar.ts` | 150 | `}` | Geometria do spinner radar | U | N |
| `packages/ui/src/components/spinner.tsx` | 43 | `}` | Spinner Soft Radar em um elemento | U | N |
| `packages/ui/src/components/sticky-accordion-header.tsx` | 18 | `}` | Cabeçalho fixo de acordeão | U | N |
| `packages/ui/src/components/text-field-machine.ts` | 102 | `}` | Máquina do botão copiar do campo | U | N |
| `packages/ui/src/components/text-field.tsx` | 196 | `}` | Campo de texto com cópia e fallback de clipboard | U | N |
| `packages/ui/src/components/text-reveal-machine.ts` | 184 | `}` | Máquina da transição de texto | U | N |
| `packages/ui/src/components/text-reveal.tsx` | 165 | `}` | Texto com revelação animada | U | N |
| `packages/ui/src/components/text-strikethrough.tsx` | 92 | `}` | Tachado animado sobre texto | U | N |
| `packages/ui/src/components/truncated-text.tsx` | 30 | `}` | Texto truncado com tooltip | U | N |
| `packages/ui/src/components/typewriter-machine.ts` | 134 | `}` | Máquina de digitação animada | U | N |
| `packages/ui/src/components/typewriter.tsx` | 70 | `}` | Componente de digitação animada | U | N |
| `packages/ui/src/context/dialog-machine.ts` | 281 | `}` | Máquina de pilha de diálogos | U | N |
| `packages/ui/src/context/dialog.tsx` | 376 | `}` | Pilha de diálogos, foco e Escape na UI | U | N |
| `packages/ui/src/context/file.tsx` | 11 | `export const useFileComponent = ctx.use` | Provedor de componente de arquivo | U | N |
| `packages/ui/src/context/focus-rescue.tsx` | 230 | `}` | Devolve foco quando item focado some | U | N |
| `packages/ui/src/context/helper.tsx` | 43 | `}` | Helper de contexto Solid com gate de prontidão | U | N |
| `packages/ui/src/context/highlight-theme.tsx` | 66 | `} satisfies Theme` | Paleta de realce de código do tema | U | N |
| `packages/ui/src/context/i18n.tsx` | 144 | `}` | Dicionário i18n, plurais e listas da UI | U | N |
| `packages/ui/src/context/index.ts` | 7 | `export * from "./i18n"` | Reexporta módulos de contexto | U | N |
| `packages/ui/src/context/marked-base.tsx` | 67 | `}` | Renderer Markdown com links externos | U | N |
| `packages/ui/src/context/marked-parser.tsx` | 154 | `export const markdownMath = mathExtensio` | Renderiza Markdown com KaTeX e Shiki | U | N |
| `packages/ui/src/context/overlay-focus.tsx` | 90 | `}` | Restaura foco de overlay conforme o gesto | U | N |
| `packages/ui/src/data-display/accordion/accordion.tsx` | 106 | `})` | Acordeão de UI sobre Kobalte | U | N |
| `packages/ui/src/data-display/avatar/avatar.tsx` | 63 | `}` | Avatar com iniciais e imagem | U | N |
| `packages/ui/src/data-display/badge/badge.tsx` | 26 | `}` | Etiqueta visual de UI | U | N |
| `packages/ui/src/data-display/diff-changes/diff-changes.tsx` | 43 | `}` | Mostra contagem de adições e remoções | U | N |
| `packages/ui/src/data-display/keybind/keybind.tsx` | 31 | `}` | Mostra teclas de atalho na UI | U | N |
| `packages/ui/src/data-display/line-comment/line-comment.tsx` | 554 | `}` | Cartão e editor de comentário de linha | U | N |
| `packages/ui/src/data-display/line-comment/machine.ts` | 400 | `}` | Máquina do editor de comentário e menções | U | N |
| `packages/ui/src/data-display/project-avatar/animation-machine.ts` | 182 | `}` | Máquina de estado da animação do avatar | U | N |
| `packages/ui/src/data-display/project-avatar/animation.ts` | 133 | `}` | Driver de quadros do avatar em hover | U | N |
| `packages/ui/src/data-display/project-avatar/generated.ts` | 225 | `}` | Geração procedural do ícone do projeto | U | N |
| `packages/ui/src/data-display/project-avatar/procedural-craft.ts` | 1079 | `export const CRAFT: Definition[] = [...T` | Estilos procedurais de ícone de projeto | U | N |
| `packages/ui/src/data-display/project-avatar/procedural-kit.ts` | 244 | `}` | Helpers de cor, ruído e dithering de ícones | U | N |
| `packages/ui/src/data-display/project-avatar/procedural-machine.ts` | 924 | `export const MACHINE: Definition[] = [..` | Estilos de avatar de máquinas e curvas (experimental) | U | N |
| `packages/ui/src/data-display/project-avatar/procedural-world.ts` | 1543 | `export const WORLD: Definition[] = [...N` | Estilos de avatar de mundo, criaturas e objetos (experimental) | U | N |
| `packages/ui/src/data-display/project-avatar/procedural.ts` | 1563 | `}` | Galeria de estilos procedurais de avatar, desenho em canvas | U | N |
| `packages/ui/src/data-display/project-avatar/project-avatar.tsx` | 246 | `}` | Componente de avatar de projeto com ícone gerado | U | N |
| `packages/ui/src/feedback/activity-ring/activity-ring.tsx` | 15 | `}` | Anel de atividade baseado no spinner | U | N |
| `packages/ui/src/feedback/loader/loader.tsx` | 34 | `}` | Componente de carregamento em SVG | U | N |
| `packages/ui/src/feedback/progress-circle/progress-circle.tsx` | 64 | `}` | Indicador circular de progresso | U | N |
| `packages/ui/src/feedback/toast/description.ts` | 10 | `}` | Limita o texto da descrição de toast a 2000 caracteres | U | N |
| `packages/ui/src/feedback/toast/machine.ts` | 115 | `}` | Registro de toasts publicados e coalescidos por chave | U | N |
| `packages/ui/src/feedback/toast/toast.tsx` | 317 | `}` | Região de toasts e registro de notificações | U | N |
| `packages/ui/src/forms/checkbox/checkbox.tsx` | 119 | `}` | Componente checkbox compacto e padrão | U | N |
| `packages/ui/src/forms/field/field.tsx` | 271 | `})` | Contexto de campo que liga label, controle e erro | U | N |
| `packages/ui/src/forms/inline-input/inline-input.tsx` | 26 | `}` | Input inline com largura e estilo | U | N |
| `packages/ui/src/forms/radio/radio.tsx` | 95 | `}` | Componente de grupo de rádio | U | N |
| `packages/ui/src/forms/redirect-paste/redirect-paste.tsx` | 92 | `}` | Campo para colar URL de redirecionamento do login | U | N |
| `packages/ui/src/forms/search-list/navigation.ts` | 54 | `}` | Navegação por setas em lista com seções | U | N |
| `packages/ui/src/forms/search-list/search-list.tsx` | 463 | `}` | Lista de busca com seções, cabeçalhos e realce | U | N |
| `packages/ui/src/forms/select/machine.ts` | 81 | `}` | Máquina de prévia do item destacado no select | U | N |
| `packages/ui/src/forms/select/select.tsx` | 281 | `}` | Componente select com agrupamento e prévia | U | N |
| `packages/ui/src/forms/switch/switch.tsx` | 35 | `}` | Componente de chave liga/desliga | U | N |
| `packages/ui/src/forms/text-input/text-input.tsx` | 115 | `}` | Campo de texto com ícones e ações | U | N |
| `packages/ui/src/forms/textarea/textarea.tsx` | 33 | `}` | Componente de área de texto | U | N |
| `packages/ui/src/forms/typeahead/controller.ts` | 59 | `}` | Controlador de linha ativa e ids de combobox | U | N |
| `packages/ui/src/forms/typeahead/machine.ts` | 253 | `}` | Máquina de busca com debounce, cache e tentativas | L,C | S |
| `packages/ui/src/forms/typeahead/typeahead.tsx` | 239 | `}` | Campo de busca com lista e estado de carregamento | U | N |
| `packages/ui/src/hooks/auto-scroll-machine.ts` | 261 | `}` | Máquina de rolagem automática para o fim do conteúdo | U | N |
| `packages/ui/src/hooks/create-auto-scroll.tsx` | 196 | `}` | Hook que liga a máquina de rolagem ao DOM | U | N |
| `packages/ui/src/hooks/index.ts` | 5 | `export * from "./spin-phase"` | Reexporta hooks de interface | U | N |
| `packages/ui/src/hooks/list-machine.ts` | 359 | `}` | Máquina de lista filtrável com carregamento e teclado | U | N |
| `packages/ui/src/hooks/spin-phase.ts` | 116 | `}` | Sincroniza fase de animações de giro na tela | U | N |
| `packages/ui/src/hooks/use-filtered-list.tsx` | 132 | `}` | Hook de lista filtrada sobre a máquina | U | N |
| `packages/ui/src/icons/catalog.ts` | 639 | `}` | Catálogo de SVG dos ícones e aliases | U | N |
| `packages/ui/src/icons/icon/icon.tsx` | 106 | `}` | Componente de ícone e sprite SVG | U | N |
| `packages/ui/src/icons/registry.ts` | 217 | `}` | Registro de ícones de terceiros em runtime | U | N |
| `packages/ui/src/layout/divider/divider.tsx` | 21 | `}` | Componente divisor com papel separador | U | N |
| `packages/ui/src/motion-tuning-features.ts` | 161 | `}` | Agrupa knobs de motion em features do painel | U | N |
| `packages/ui/src/motion-tuning-fields.ts` | 42 | `}` | Campos de edição dos knobs de motion | U | N |
| `packages/ui/src/motion-tuning.ts` | 323 | `}` | Registro e persistência local de knobs de motion | U | N |
| `packages/ui/src/motion/index.ts` | 13 | `export * from "./slider"` | Reexporta primitivas de movimento | U | N |
| `packages/ui/src/motion/loop.ts` | 139 | `export const frameLoop = createFrameLoop` | Loop de quadros sem alocar por frame | U | N |
| `packages/ui/src/motion/reduced.ts` | 66 | `}` | Detecta preferência de movimento reduzido | U | N |
| `packages/ui/src/motion/slider.ts` | 45 | `}` | Matemática de passos de slider | U | N |
| `packages/ui/src/motion/solid.ts` | 309 | `}` | Primitivas de movimento para Solid | U | N |
| `packages/ui/src/motion/spring.ts` | 125 | `}` | Mola amortecida analítica | U | N |
| `packages/ui/src/motion/velocity.ts` | 46 | `}` | Rastreador de velocidade de ponteiro | U | N |
| `packages/ui/src/motion/waapi.ts` | 89 | `}` | Animações WAAPI de entrada e deslize | U | N |
| `packages/ui/src/navigation/menu/machine.ts` | 109 | `}` | Máquina de estados do menu suspenso | U | N |
| `packages/ui/src/navigation/menu/menu.tsx` | 600 | `})` | Componente de menu suspenso e de contexto | U | N |
| `packages/ui/src/navigation/menu/submenu-machine.ts` | 67 | `const open = (sub: string): SubmenuState` | Máquina de estados de submenus | U | N |
| `packages/ui/src/navigation/segmented-control/machine.ts` | 72 | `}` | Máquina do indicador do controle segmentado | U | N |
| `packages/ui/src/navigation/segmented-control/segmented-control.tsx` | 396 | `}` | Componente de controle segmentado | U | N |
| `packages/ui/src/navigation/tab-state-indicator.tsx` | 38 | `}` | Ícone SVG de estado de aba | U | N |
| `packages/ui/src/navigation/tabs/tabs.tsx` | 212 | `})` | Componente de abas com variantes e botão de fechar | U | N |
| `packages/ui/src/overlays/dialog/dialog.tsx` | 192 | `}` | Componente de diálogo, tamanhos e foco inicial | U | N |
| `packages/ui/src/overlays/mcp-sign-in/machine.ts` | 343 | `}` | Máquina de estados do sign-in OAuth de MCP | X | S |
| `packages/ui/src/overlays/mcp-sign-in/mcp-sign-in.ts` | 159 | `}` | Driver que executa efeitos do sign-in MCP | X | S |
| `packages/ui/src/overlays/tooltip/machine.ts` | 312 | `}` | Máquina de estados do tooltip da interface | U | N |
| `packages/ui/src/overlays/tooltip/tooltip.tsx` | 290 | `}` | Componente tooltip sobre Kobalte | U | N |
| `packages/ui/src/storybook/fixtures.ts` | 51 | `}` | Fixtures de exemplo para storybook | U | N |
| `packages/ui/src/storybook/scaffold.tsx` | 65 | `}` | Scaffold de storybook com tratamento de erro | U | N |
| `packages/ui/src/theme/color.ts` | 290 | `}` | Conversões de cor e geração de escalas OKLCH | U | N |
| `packages/ui/src/theme/context.tsx` | 361 | `})` | Contexto de tema: estado, persistência e aplicação de CSS | U | N |
| `packages/ui/src/theme/index.ts` | 35 | `export { ThemeProvider, useTheme, type C` | Reexporta a API pública do tema | U | N |
| `packages/ui/src/theme/machine.ts` | 508 | `}` | Máquina de estados do tema (seleção, prévia, carregamento) | U | N |
| `packages/ui/src/theme/resolve.ts` | 561 | `}` | Resolve tokens de tema em variáveis CSS | U | N |
| `packages/ui/src/theme/types.ts` | 75 | `export type ResolvedV2Theme = Record<st` | Tipos de tema, cor e tokens resolvidos | U | N |
| `packages/ui/src/theme/v2/avatar.ts` | 48 | `}` | Cores fixas de avatar do tema v2 | U | N |
| `packages/ui/src/theme/v2/default-primitives.ts` | 114 | `}` | Primitivas de cor padrão do tema v2 | U | N |
| `packages/ui/src/theme/v2/foreground.ts` | 69 | `}` | Cores de texto e ícone com contraste do tema v2 | U | N |
| `packages/ui/src/theme/v2/mapping.ts` | 180 | `}` | Mapa semântico de tokens claro e escuro do tema v2 | U | N |
| `packages/ui/src/theme/v2/resolve.ts` | 163 | `}` | Resolve primitivas e tokens do tema v2 em CSS | U | N |
| `packages/ui/src/typography/slash/slash.tsx` | 16 | `}` | Componente separador "/" entre segmentos | U | N |
| `packages/ui/src/typography/text-shimmer/machine.ts` | 90 | `}` | Máquina de estados do efeito shimmer de texto | U | N |
| `packages/ui/src/typography/text-shimmer/text-shimmer.tsx` | 81 | `}` | componente de texto com brilho e maquina de estados | U | N |
| `packages/ui/src/typography/wordmark/wordmark.tsx` | 73 | `}` | SVG da marca com mascara de gradiente | U | N |
| `packages/ui/vite.config.ts` | 61 | `}` | config do vite e busca de icones de provedores no build | U | N |
