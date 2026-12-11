# Design System — Configurador de Volante Force Feedback

> Documento-base de identidade visual, experiência e padrões de interface para o aplicativo de configuração de um volante DIY com force feedback (FFB).
>
> **Status:** proposta inicial — adaptar os limites, nomes e recursos aos componentes reais do hardware e do firmware.
> **Idioma da interface:** português (Brasil), com termos técnicos em inglês quando forem padrão no universo de simulação.
> **Plataforma-alvo:** desktop primeiro, com adaptação para telas menores.

---

## 1. Visão do produto

O aplicativo é o centro de configuração, calibração e diagnóstico de um volante de simulação caseiro. Ele deve permitir que o usuário entenda o estado do dispositivo, ajuste o comportamento do force feedback, gerencie perfis e identifique problemas sem precisar navegar por telas confusas.

A interface deve transmitir a sensação de um equipamento técnico de simulação: precisa, sólida, responsiva e confiável. A estética pode lembrar softwares de telemetria e painéis de cockpit, mas sem excesso de elementos decorativos.

### Objetivos principais

1. Mostrar imediatamente se o volante está conectado e pronto para uso.
2. Tornar os ajustes de FFB compreensíveis, com nomes, unidades, descrições e pré-visualização quando possível.
3. Separar configuração cotidiana de calibração e diagnóstico avançados.
4. Permitir salvar, duplicar, importar e exportar perfis.
5. Evitar alterações perigosas ou inesperadas durante testes de força e calibração.
6. Manter consistência visual entre todas as telas e componentes.

### Princípios de experiência

- **Clareza antes de decoração:** cada controle precisa explicar o que altera.
- **Feedback imediato:** alterações devem mostrar o valor atual e seu estado de aplicação.
- **Controle do usuário:** alterações importantes podem ser pré-visualizadas, aplicadas ou revertidas.
- **Segurança por padrão:** testes de força começam desativados e usam limites informados pelo firmware/hardware.
- **Progressive disclosure:** opções básicas primeiro; controles avançados ficam em seções expansíveis.
- **Consistência:** o mesmo tipo de ação deve ter a mesma aparência e comportamento em todo o aplicativo.

---

## 2. Direção visual

### Conceito

**Sim Racing Control Center** — uma central de controle técnica, inspirada em equipamentos de telemetria, instrumentação automotiva e interfaces de simuladores.

A interface deve usar superfícies escuras, alto contraste, tipografia legível e uma cor de destaque fria para ações principais. O âmbar fica reservado para alertas e informações que exigem atenção.

Evitar:

- excesso de neon, brilho ou efeitos de luz;
- gradientes fortes em grandes superfícies;
- sombras pesadas e cartões com aparência de aplicativo mobile genérico;
- indicadores circulares decorativos sem valor funcional;
- muitos gráficos simultâneos na tela inicial;
- usar apenas cores para comunicar estados.

### Personalidade visual

- Técnica, sem parecer complicada.
- Esportiva, sem parecer um jogo arcade.
- Moderna, sem depender de tendências passageiras.
- Densa o suficiente para usuários avançados, mas organizada para iniciantes.

---

## 3. Paleta de cores

Usar os tokens abaixo como fonte única de verdade. Não inserir cores arbitrárias diretamente nos componentes.

| Token | Cor | Uso |
|---|---|---|
| `bg-app` | `#0B0F14` | Fundo principal da aplicação |
| `bg-sidebar` | `#0E141C` | Barra lateral |
| `surface-1` | `#141C26` | Cartões e painéis principais |
| `surface-2` | `#1A2531` | Campos, menus e cartões elevados |
| `surface-3` | `#22303D` | Hover, seleção discreta e superfícies de apoio |
| `border-subtle` | `#293746` | Divisórias e bordas discretas |
| `border-strong` | `#405164` | Bordas com maior destaque |
| `text-primary` | `#F2F6FA` | Texto principal |
| `text-secondary` | `#A8B5C3` | Descrições e texto secundário |
| `text-muted` | `#748394` | Metadados e conteúdo desabilitado |
| `accent` | `#27C2D1` | Ação principal, foco e seleção |
| `accent-hover` | `#4AD2DE` | Hover da cor principal |
| `accent-pressed` | `#159AA8` | Estado pressionado |
| `success` | `#35C88A` | Conectado, salvo e operação concluída |
| `warning` | `#F2B84B` | Atenção e configuração incompleta |
| `danger` | `#EF626C` | Erros, desconexão crítica e ações destrutivas |
| `info` | `#6DA8F5` | Informação neutra |

### Regras de uso

- `accent` deve destacar a ação primária da tela, o foco atual ou o item selecionado. Não pintar todos os botões com essa cor.
- `success`, `warning` e `danger` devem sempre acompanhar texto ou ícone, nunca aparecer isoladamente como único sinal.
- `text-muted` não deve ser usado em textos longos ou informações essenciais.
- Bordas devem ser discretas. Use contraste de superfície antes de adicionar contornos fortes.
- Não usar vermelho apenas para chamar atenção visual; reservar para erro ou risco real.

### CSS custom properties

```css
:root {
  color-scheme: dark;

  --bg-app: #0B0F14;
  --bg-sidebar: #0E141C;
  --surface-1: #141C26;
  --surface-2: #1A2531;
  --surface-3: #22303D;

  --border-subtle: #293746;
  --border-strong: #405164;

  --text-primary: #F2F6FA;
  --text-secondary: #A8B5C3;
  --text-muted: #748394;

  --accent: #27C2D1;
  --accent-hover: #4AD2DE;
  --accent-pressed: #159AA8;

  --success: #35C88A;
  --warning: #F2B84B;
  --danger: #EF626C;
  --info: #6DA8F5;
}
```

---

## 4. Tipografia

### Famílias recomendadas

- **Interface:** Inter. Alternativas: Roboto ou system UI.
- **Números técnicos e telemetria:** JetBrains Mono. Alternativas: IBM Plex Mono ou monospace.

Usar números tabulares (`font-variant-numeric: tabular-nums`) em valores que mudam, como ângulo, força, frequência, temperatura e porcentagem. Isso evita que os elementos mudem de largura durante a atualização.

### Escala tipográfica

| Token | Tamanho | Peso | Aplicação |
|---|---:|---:|---|
| `display` | 30 px | 700 | Título de dashboard, usado com moderação |
| `h1` | 24 px | 700 | Título da página |
| `h2` | 18 px | 650 | Título de seção ou painel |
| `h3` | 15 px | 600 | Título de cartão |
| `body` | 14 px | 400 | Texto padrão |
| `body-strong` | 14 px | 600 | Valores e rótulos importantes |
| `small` | 12 px | 400 | Ajuda, metadados e descrições curtas |
| `micro` | 11 px | 500 | Etiquetas técnicas e unidades secundárias |
| `metric` | 26–32 px | 600 | Leitura de valor importante |

### Regras

- Títulos devem descrever a função da tela, não usar frases publicitárias.
- Rótulos de campos devem ficar acima do controle, sempre que houver espaço.
- Não usar texto inteiro em caixa alta. Reservar letras maiúsculas para pequenas etiquetas técnicas.
- Evitar textos secundários abaixo de 12 px.

---

## 5. Layout e grid

### Estrutura desktop

A aplicação deve usar uma estrutura persistente com navegação lateral, cabeçalho e área de conteúdo.

```text
┌──────────────────────────────────────────────────────────────────────┐
│ Sidebar       │ Topbar: página / dispositivo / estado / perfil       │
│               ├──────────────────────────────────────────────────────┤
│ Visão geral   │                                                      │
│ Volante       │                  Área de conteúdo                     │
│ Force Feedback│                                                      │
│ Efeitos       │                                                      │
│ Calibração    │                                                      │
│ Perfis        │                                                      │
│ Diagnóstico   │                                                      │
│               │                                                      │
│ Configurações │                                                      │
└──────────────────────────────────────────────────────────────────────┘
```

### Medidas recomendadas

- Sidebar: 224–248 px.
- Topbar: 60–68 px.
- Área de conteúdo: padding de 24–32 px.
- Largura máxima de conteúdo: 1440 px; em telas largas, manter alinhamento e não esticar os controles excessivamente.
- Grid: 12 colunas em desktop, com espaçamento de 16–20 px.
- Cards: padding de 16–20 px.
- Distância entre seções: 24–32 px.

### Responsividade

- **Acima de 1200 px:** sidebar fixa e layout completo.
- **768–1199 px:** sidebar recolhível; cartões em duas colunas quando fizer sentido.
- **Abaixo de 768 px:** navegação compacta, cartões em uma coluna e gráficos com menos detalhes.
- Não esconder controles essenciais em telas pequenas. Permitir rolagem e reorganização, em vez de comprimir rótulos e valores.

---

## 6. Navegação e arquitetura de informação

A navegação deve refletir as tarefas do usuário, não os módulos internos do firmware.

| Tela | Objetivo | Conteúdo principal |
|---|---|---|
| Visão geral | Entender rapidamente o estado do volante | Conexão, dispositivo, perfil ativo, resumo FFB e atalhos |
| Volante | Ajustar características físicas e de entrada | Rotação, centro, eixo, deadzone e leitura do volante |
| Force Feedback | Ajustar a resposta geral de força | Ganho, força máxima, clipping e filtros disponíveis |
| Efeitos | Ajustar efeitos individuais | Damping, friction, inertia, spring, damper e outros suportados |
| Calibração | Configurar e validar o hardware | Centro, limites, eixo, sensor e procedimento guiado |
| Perfis | Gerenciar configurações | Criar, duplicar, renomear, importar, exportar e ativar |
| Diagnóstico | Investigar comportamento e falhas | Estado do firmware, eventos, sensores e logs disponíveis |
| Atualização | Instalar outra variante/versão do firmware na placa | Placa detectada, lista de variantes com opções decodificadas, confirmação, progresso da gravação (bootloader + avrdude) e verificação da versão instalada |
| Configurações | Ajustar o próprio aplicativo | Idioma, tema, inicialização, unidades e preferências |

**Importante:** mostrar somente recursos realmente suportados pelo firmware e pelo hardware conectado. Se uma função não estiver disponível, explicar isso em vez de exibir um controle falso ou sem efeito.

---

## 7. Componentes fundamentais

### 7.1 Sidebar

- Marca ou nome do aplicativo no topo.
- Itens com ícone e texto.
- Item ativo com fundo `surface-3` e marcador lateral `accent`.
- Estado de conexão discreto no rodapé.
- Não depender apenas do ícone: manter rótulos visíveis no modo expandido.

### 7.2 Topbar

Deve conter:

- título da página;
- nome ou identificador do dispositivo;
- estado de conexão;
- perfil ativo;
- indicador de alterações não aplicadas, quando houver.

O status deve distinguir pelo menos: **Conectado**, **Conectando**, **Desconectado**, **Reconectando** e **Erro**.

### 7.3 Cards

- Fundo `surface-1`.
- Borda de 1 px em `border-subtle`.
- Raio de 10–12 px.
- Padding de 16–20 px.
- Título pequeno no topo; conteúdo com hierarquia clara.
- Evitar cards dentro de cards sem necessidade.

### 7.4 Botões

| Tipo | Aparência | Uso |
|---|---|---|
| Primary | Fundo `accent`, texto escuro de alto contraste | Ação principal, por exemplo Aplicar perfil |
| Secondary | Fundo `surface-2`, texto principal | Ações comuns, por exemplo Salvar |
| Ghost | Sem fundo, texto secundário | Ações de baixo destaque |
| Danger | Fundo ou borda em `danger` | Excluir perfil, interromper operação em erro crítico |

Estados obrigatórios: padrão, hover, pressionado, foco por teclado, desabilitado e carregando.

Regras:

- Uma ação primária por painel ou fluxo.
- Botões destrutivos devem ter confirmação contextual.
- Não usar botão de perigo para ações que podem ser desfeitas facilmente.
- Não trocar o texto do botão por um spinner sem preservar o contexto da ação.

### 7.5 Campos e sliders

Os controles para ajustes de FFB devem oferecer três formas de entendimento:

1. Nome do parâmetro.
2. Valor atual com unidade.
3. Explicação breve do efeito do ajuste.

Padrão de slider:

```text
Ganho geral                                      75 %
[──────────────●───────────────────────────────]  75
Controla a intensidade global do efeito enviado ao volante.
```

Regras:

- Exibir o valor numérico ao lado do slider.
- Permitir edição numérica quando o parâmetro admitir precisão.
- Mostrar unidade: `%`, `°`, `Hz`, `ms`, `A`, `V`, `°C`, conforme aplicável.
- Respeitar limites vindos da configuração real do dispositivo/firmware.
- Não inventar faixa mínima, máxima ou passo de controle.
- Usar debounce para evitar enviar dezenas de comandos por segundo ao hardware durante o arraste.
- Permitir cancelar ou restaurar o valor anterior.
- Para parâmetros avançados, oferecer tooltip ou texto de ajuda.

### 7.6 Switches e seletores

- Usar switch para ligar/desligar um recurso independente.
- Usar radio buttons quando a escolha entre poucas opções precisa ficar visível.
- Usar select para listas longas ou pouco frequentes.
- Quando um controle estiver indisponível, explicar o motivo: dispositivo incompatível, firmware antigo ou sensor não detectado.

### 7.7 Badges de estado

Estados padronizados:

- `Online` — verde;
- `Aguardando` — âmbar;
- `Desconectado` — cinza;
- `Falha` — vermelho;
- `Não suportado` — cinza.

Sempre apresentar texto junto do indicador.

### 7.8 Notificações

- Sucesso: confirmação curta, sem interromper o fluxo.
- Aviso: apresentar consequência e ação recomendada.
- Erro: dizer o que falhou e como recuperar, quando possível.
- Não usar notificações para mensagens que precisam permanecer visíveis; nesse caso, usar um painel de estado.

---

## 8. Especificação das telas

### 8.1 Visão geral

A tela inicial deve responder em poucos segundos:

- O volante está conectado?
- Qual dispositivo e firmware estão ativos?
- Qual perfil está carregado?
- As configurações estão aplicadas ou há alterações pendentes?
- Existe algum alerta que precisa de atenção?

Composição sugerida:

1. **Status do dispositivo:** conexão, nome, versão do firmware e última comunicação, caso disponível.
2. **Perfil ativo:** nome, botão para trocar e indicação de alterações pendentes.
3. **Resumo do FFB:** ganho geral e parâmetros principais, sem duplicar todos os controles da tela própria.
4. **Leituras ao vivo:** posição do volante, entrada/saída de força ou sensores, somente quando o firmware realmente fornecer esses dados.
5. **Ações rápidas:** calibrar, abrir ajustes de FFB e visualizar diagnóstico.

Não colocar um gráfico grande como elemento principal se ele não ajudar a tomar uma decisão.

### 8.2 Volante

Organizar em grupos:

- **Ângulo de rotação:** faixa suportada, valor configurado e unidade em graus.
- **Centro:** leitura atual, procedimento para centralizar e opção de salvar o centro.
- **Eixo de entrada:** leitura bruta e normalizada, quando disponíveis.
- **Deadzone:** ajuste de zona morta, com explicação sobre perda de precisão perto do centro.
- **Direção e inversão:** opções de sentido do eixo, quando necessárias.

Incluir uma representação visual do ângulo apenas como apoio. O valor numérico continua sendo a referência principal.

### 8.3 Force Feedback

Separar ajustes globais de efeitos específicos.

Possíveis parâmetros, dependendo do firmware:

- ganho geral;
- limite de força ou corrente, quando exposto de forma segura pelo firmware;
- saturação/clipping;
- força mínima, se implementada;
- filtros e suavização;
- frequência de atualização, se configurável e suportada.

Cada parâmetro deve ter descrição, valor, unidade, limites reais e indicação do momento em que a alteração passa a valer.

**Clipping:** se houver dados suficientes, mostrar um indicador simples de clipping e um histórico curto. Não afirmar que existe clipping apenas com base em uma estimativa visual.

### 8.4 Efeitos

Usar uma lista ou grade organizada por efeito. Exemplos comuns no ecossistema FFB — exibir somente os que o projeto implementar:

- Damping;
- Friction;
- Inertia;
- Spring;
- Damper;
- Smoothing ou filtro;
- Efeitos adicionais específicos do firmware.

Para cada efeito:

- switch para habilitar, se aplicável;
- controle de intensidade;
- explicação curta;
- indicação de dependências ou incompatibilidades.

Evitar apresentar termos como se fossem equivalentes. Damping, friction e inertia têm comportamentos diferentes e precisam de descrições distintas.

### 8.5 Calibração

A calibração deve ser um fluxo guiado, com etapas numeradas e indicação de progresso.

Etapas possíveis — adaptar ao hardware:

1. Verificar conexão e versão do firmware.
2. Confirmar que a área ao redor do volante está livre.
3. Confirmar que o sistema de força está desativado ou em modo seguro.
4. Capturar o centro do eixo.
5. Identificar os limites de rotação por procedimento controlado.
6. Verificar sentido do eixo e consistência das leituras.
7. Revisar os resultados.
8. Salvar a calibração.

Não executar movimento automático de alta força sem uma ação consciente do usuário e sem os limites de segurança definidos no firmware. A interface não deve tentar substituir proteções elétricas, mecânicas ou de firmware.

### 8.6 Perfis

Cada perfil deve guardar apenas parâmetros compatíveis com o dispositivo e com a versão do esquema de configuração.

Ações:

- criar;
- renomear;
- duplicar;
- ativar;
- exportar;
- importar;
- restaurar padrões.

Ao importar um perfil:

- validar formato e versão;
- validar os limites dos valores;
- identificar parâmetros desconhecidos;
- mostrar um resumo antes de aplicar;
- nunca sobrescrever silenciosamente o perfil ativo.

### 8.7 Diagnóstico

Dividir em blocos claros:

- dispositivo e conexão;
- versão do firmware;
- estado de sensores;
- comunicação e frequência de atualização, caso medida;
- eventos e erros;
- logs exportáveis.

Os dados devem ser rotulados com unidade e origem. Distinguir **valor medido**, **valor calculado** e **valor configurado**. Não exibir temperatura, corrente, tensão ou posição se o hardware não tiver uma fonte real para esses dados.

### 8.8 Atualização de firmware

Tela dedicada a instalar uma variante/versão do firmware na placa conectada:

1. **Placa detectada:** porta serial, produto e VID/PID USB fornecidos pelo sistema operacional; compatibilidade indicada por texto (nunca só por cor).
2. **Escolha da variante:** lista as imagens realmente embarcadas no aplicativo, com as opções da versão decodificadas em linguagem humana (ex.: `d` = sem encoder óptico). Builds marcados como anteriores/defasados devem ser sinalizados como tal.
3. **Confirmação explícita** antes de gravar, mostrando placa, porta e variante de destino, com o aviso para manter mãos fora do aro e não desconectar o USB (regra §10).
4. **Progresso por etapas** (detecção → bootloader → gravação → verificação) com o log técnico acessível; em caso de falha, preservar o log e dizer como recuperar (repetir ou desconectar/reconectar).
5. **Verificação pós-gravação:** reler a versão do dispositivo e só então afirmar o sucesso.
6. **Disponibilidade por plataforma:** se a plataforma (ex.: navegador) não consegue gravar firmware, a tela explica a limitação e indica o app desktop — sem controle falso de instalação (§6).

---

## 9. Fluxos de interação

### 9.1 Primeira conexão

1. Abrir a aplicação e exibir o estado de procura pelo dispositivo.
2. Encontrar o dispositivo e mostrar sua identificação.
3. Ler os recursos e limites anunciados pelo firmware.
4. Verificar se existe perfil compatível.
5. Orientar o usuário para calibração inicial, se necessária.
6. Liberar os controles compatíveis.

### 9.2 Alteração de parâmetros

1. O usuário modifica um ou mais controles.
2. O aplicativo marca a seção como **Não aplicado**.
3. O usuário pode aplicar ou descartar as alterações.
4. Durante a aplicação, mostrar progresso e impedir envio duplicado.
5. Após confirmação do dispositivo, marcar como **Aplicado**.
6. Se houver falha, preservar os valores editados e informar que o dispositivo pode continuar com a configuração anterior.

Se o produto optar por aplicação em tempo real, manter a mesma lógica de confirmação de comunicação e oferecer um comando claro de restaurar o último estado aplicado.

### 9.3 Desconexão

- Mostrar o estado na topbar e na tela atual.
- Desabilitar apenas os controles que dependem do dispositivo.
- Preservar alterações locais não aplicadas.
- Tentar reconectar conforme a estratégia de comunicação do aplicativo.
- Informar quando a conexão for restabelecida.

### 9.4 Restaurar padrões

- Explicar quais parâmetros serão restaurados.
- Distinguir padrão do aplicativo, padrão do perfil e padrão do firmware.
- Pedir confirmação antes de substituir configurações existentes.
- Não executar movimento do motor como consequência implícita de restaurar valores.

---

## 10. Segurança e prevenção de erros

O aplicativo controla um equipamento físico capaz de aplicar torque. Por isso, a interface deve tratar comandos de força como operações físicas, não como simples preferências visuais.

Requisitos de UX:

- Na primeira inicialização, começar com a saída de força desativada ou no estado seguro definido pelo firmware.
- Não ativar o motor automaticamente ao iniciar o aplicativo, conectar USB ou carregar um perfil.
- Exigir ação explícita para iniciar testes de força.
- Antes de um teste, mostrar instruções para manter mãos, cabos e objetos fora de áreas de esmagamento ou enroscamento.
- Disponibilizar um comando de parada acessível durante o teste, quando o hardware oferecer suporte.
- Não permitir que a interface ultrapasse limites de corrente, torque, temperatura ou rotação impostos pelo firmware.
- Exibir avisos quando o firmware informar sobre temperatura, corrente ou outro limite excedido.
- Diferenciar erro de comunicação de erro físico reportado pelo controlador.
- Não apresentar a interface como substituta de botão físico de emergência, proteção elétrica ou intertravamento de hardware.

**Regra de projeto:** limites críticos devem ser validados no firmware/controlador. A interface pode orientar e bloquear ações, mas não deve ser a única camada de proteção.

---

## 11. Gráficos, medidores e telemetria

Usar gráficos somente quando ajudarem a entender um comportamento ou diagnosticar um problema.

### Elementos recomendados

- **Barra de posição:** leitura do eixo em relação ao centro.
- **Medidor de força:** valor solicitado e valor aplicado, caso ambos sejam disponibilizados.
- **Indicador de clipping:** percentual ou ocorrência de saturação, desde que calculado com dados válidos.
- **Gráfico temporal:** sinal de entrada e resposta do controlador durante um intervalo curto.
- **Log de eventos:** lista com horário, nível, origem e mensagem.

### Regras de visualização

- Identificar eixo X, eixo Y, unidade e intervalo.
- Mostrar legenda quando houver mais de uma série.
- Não usar animação contínua sem necessidade.
- Permitir pausar a atualização ao analisar dados.
- Indicar quando os dados estiverem atrasados ou indisponíveis.
- Não confundir força solicitada pelo jogo com força efetivamente aplicada pelo hardware.

---

## 12. Espaçamento, raios e elevação

Usar uma escala baseada em múltiplos de 4 px.

| Token | Valor | Uso |
|---|---:|---|
| `space-1` | 4 px | Separação mínima |
| `space-2` | 8 px | Elementos próximos |
| `space-3` | 12 px | Padding compacto |
| `space-4` | 16 px | Padding padrão |
| `space-5` | 20 px | Espaço entre controles |
| `space-6` | 24 px | Separação entre blocos |
| `space-8` | 32 px | Separação entre seções |
| `space-10` | 40 px | Separação ampla |
| `space-12` | 48 px | Espaço de composição |

### Border radius

- `radius-sm`: 6 px — chips e elementos pequenos.
- `radius-md`: 8 px — campos e botões.
- `radius-lg`: 12 px — cards e painéis.
- `radius-xl`: 16 px — modais ou áreas de destaque.
- `radius-full`: 999 px — badges e switches.

### Elevação

Priorizar contraste entre superfícies. Usar sombra apenas quando necessário para comunicar sobreposição, como menus e modais. Evitar sombras em todos os cartões.

---

## 13. Ícones e ilustrações

- Usar uma única família de ícones, preferencialmente Lucide ou equivalente.
- Tamanho padrão: 18–20 px na navegação; 16 px em controles; 24 px em estados vazios.
- Usar ícones simples, com traço consistente.
- Não misturar ícones outline, preenchidos e 3D.
- Ícones de ação devem ter tooltip quando seu significado não for óbvio.
- Não usar emojis na interface principal.

Ilustrações devem ser raras. Em estados vazios, preferir ícone simples e orientação textual.

---

## 14. Estados de interface

Toda tela que depende do hardware deve prever os estados abaixo.

| Estado | Comportamento |
|---|---|
| Loading | Mostrar progresso e preservar a estrutura da tela |
| Sem dispositivo | Explicar como conectar e oferecer nova tentativa |
| Conectando | Mostrar atividade sem bloquear áreas que não dependem da conexão |
| Conectado | Liberar os controles compatíveis |
| Desconectado | Preservar edições locais e desabilitar comandos dependentes do hardware |
| Erro | Explicar o problema e oferecer recuperação quando possível |
| Sem dados | Explicar por que a leitura não está disponível |
| Não suportado | Identificar o recurso incompatível e evitar controle inoperante |
| Alterações pendentes | Indicar que a interface e o dispositivo podem estar com valores diferentes |
| Aplicando | Mostrar progresso e impedir envio duplicado |

### Mensagens de exemplo

- **Sem dispositivo:** “Nenhum volante encontrado. Verifique a conexão USB e tente novamente.”
- **Firmware incompatível:** “Este firmware não informa os recursos necessários para esta configuração.”
- **Alterações pendentes:** “Há alterações que ainda não foram aplicadas ao volante.”
- **Aplicação concluída:** “Configurações aplicadas e confirmadas pelo dispositivo.”
- **Falha ao aplicar:** “Não foi possível confirmar a aplicação. Os valores editados foram mantidos nesta tela.”

As mensagens devem explicar o estado real. Não mostrar “Salvo” antes da confirmação da operação.

---

## 15. Acessibilidade e usabilidade

- Garantir contraste adequado entre texto e fundo.
- Manter foco de teclado visível.
- Permitir navegação por Tab, Shift+Tab, Enter, Espaço e setas nos controles apropriados.
- Não depender exclusivamente de cor para representar estados.
- Associar rótulos e descrições aos campos.
- Permitir operação sem mouse sempre que possível.
- Respeitar preferência de redução de movimento do sistema.
- Evitar texto muito pequeno.
- Não mover o layout quando valores de telemetria forem atualizados.
- Em sliders, oferecer entrada numérica alternativa quando aplicável.

---

## 16. Microcopy e nomenclatura

Manter os mesmos nomes em toda a aplicação. Quando o termo técnico em inglês for amplamente reconhecido, apresentar o termo em inglês acompanhado de uma descrição em português na primeira ocorrência.

| Preferir | Evitar |
|---|---|
| Ganho geral | Potência mágica |
| Centro do volante | Zero, sem contexto |
| Ângulo de rotação | Giro |
| Zona morta (Deadzone) | Espaço vazio |
| Suavização (Smoothing) | Filtro misterioso |
| Força solicitada | Força real, quando não medida |
| Força aplicada | Força do jogo, quando não for o caso |
| Aplicar alterações | OK |
| Restaurar padrão | Reset, sem explicar o que será resetado |

Tom de voz: direto, técnico e claro. Frases curtas. Não usar linguagem de marketing em mensagens de erro ou configuração.

---

## 17. Organização dos componentes no código

Separar tokens, componentes genéricos e componentes específicos do domínio do volante.

Estrutura conceitual sugerida:

```text
src/
  design-system/
    tokens/
      colors
      typography
      spacing
      radius
    components/
      Button
      Card
      Field
      SliderField
      SwitchField
      SelectField
      StatusBadge
      Tooltip
      Dialog
      Toast
      EmptyState
      SectionHeader
  features/
    dashboard/
    wheel/
    force-feedback/
    effects/
    calibration/
    profiles/
    diagnostics/
    settings/
  layouts/
    AppShell
    Sidebar
    Topbar
  services/
    device-communication
    profile-storage
    telemetry
```

A estrutura acima é uma referência, não uma exigência de framework. O ponto importante é não misturar regras visuais com comunicação de hardware.

### Regras de implementação

- Componentes genéricos não devem conhecer comandos específicos do motor.
- Componentes de domínio recebem valores, limites e estados já validados pela camada de aplicação.
- A camada de comunicação deve informar o estado real do dispositivo.
- A interface deve distinguir valor local editado de valor confirmado no hardware.
- Validar entradas no frontend e novamente no firmware.
- Centralizar tokens e estilos; evitar CSS duplicado por tela.

---

## 18. Critérios de qualidade visual

Antes de considerar uma tela pronta, verificar:

- [ ] O título explica claramente onde o usuário está?
- [ ] A hierarquia entre título, seção, rótulo e valor está clara?
- [ ] Existe apenas uma ação primária por área?
- [ ] Todos os campos têm rótulo, unidade e ajuda quando necessário?
- [ ] Estados de loading, erro, vazio e desconexão foram desenhados?
- [ ] O usuário sabe se o valor foi apenas editado ou aplicado ao dispositivo?
- [ ] Os controles respeitam os limites reais recebidos do firmware?
- [ ] A tela funciona com teclado e foco visível?
- [ ] A interface continua legível em uma janela menor?
- [ ] Não há elementos decorativos competindo com os dados importantes?

---

## 19. Diretriz de consistência para novas telas

Toda nova tela deve seguir esta sequência:

1. Definir a tarefa principal que o usuário precisa concluir.
2. Definir os dados necessários e sua origem: hardware, firmware, perfil ou aplicação.
3. Definir os estados possíveis, inclusive desconexão e falha.
4. Escolher componentes existentes antes de criar um novo.
5. Usar os tokens de cor, tipografia, espaçamento e raio deste documento.
6. Definir como a alteração será aplicada, confirmada e revertida.
7. Revisar acessibilidade, responsividade e segurança.

Uma nova cor, tamanho, botão ou padrão visual só deve ser criado quando os tokens e componentes atuais não resolverem o problema. Nesse caso, atualizar este documento para que a decisão passe a valer para o restante do aplicativo.

---

## 20. Decisões pendentes para a versão final

Este documento fornece uma base visual e de UX. Antes de fechar a especificação do produto, preencher estas decisões com dados reais do projeto:

- Nome e logotipo do aplicativo.
- Sistema operacional e framework de interface.
- Protocolo de comunicação com o controlador.
- Recursos efetivamente suportados pelo firmware.
- Faixas, unidades e limites reais de cada parâmetro.
- Quais sensores existem e quais valores são medidos.
- Como o hardware implementa parada de emergência e limites de força.
- Quais dados de telemetria podem ser lidos em tempo real.
- Formato e versionamento dos arquivos de perfil.

**Não preencher esses pontos com valores fictícios.** Quando um dado ainda não existir, a interface deve indicar que ele não está disponível ou deixar o recurso fora da tela até sua implementação.

---

## Resumo da direção

O aplicativo deve parecer uma central de configuração de sim racing: fundo grafite, superfícies discretas, texto claro, ciano como destaque e âmbar/vermelho apenas para atenção e falhas. A navegação deve ser orientada às tarefas do usuário; os ajustes devem apresentar valor, unidade e explicação; e toda comunicação com o volante deve deixar claro o que está editado, aplicado ou confirmado. Segurança e limites físicos pertencem ao firmware e ao hardware, com a interface atuando como uma camada adicional de orientação e prevenção.
