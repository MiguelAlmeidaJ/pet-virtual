# Ninho Pet — v0.1.0

Protótipo de um companheiro virtual original que cresce com o usuário. Nome provisório do produto e personagem inicial (Pingo). Arte própria em pixel art, sem assets de terceiros.

## Executar no Windows

Requisitos de desenvolvimento: Windows 10/11 de 64 bits, Node.js 22 ou 24, npm e uma conexão para instalar as dependências.

```powershell
npm ci
npm test
npm start
```

- Clique no gatinho para fazer carinho; arraste para reposicionar.
- Clique com o botão direito para abrir o menu; duplo clique para abrir os cuidados.
- A bandeja do sistema também abre o painel e permite encerrar o aplicativo.
- Pelo painel, altere o nome, alimente, brinque, descanse ou acorde o pet.
- O pet caminha na área útil do monitor, evita caminhar durante arraste, descanso ou inatividade longa, e pode emitir cumprimentos.
- O progresso é salvo localmente a cada ação e periodicamente. Fechar o painel não encerra o pet; escolha Sair no menu de contexto ou na bandeja para encerrar.

## Gerar um instalador

Em um computador Windows:

```powershell
npm ci
npm run dist:win
```

O Electron Builder cria o instalador NSIS em `release/`. A configuração padrão não possui certificado de assinatura de código. O Windows pode exibir um aviso de editor desconhecido para builds de desenvolvimento, portanto valide a origem. A distribuição comercial deverá utilizar assinatura de código.

Para gerar uma versão portátil em Windows:

```powershell
npx electron-builder --win portable --x64
```

O projeto inclui um workflow opcional de CI para Windows; após colocar o código em um repositório GitHub, execute manualmente o workflow **Build Windows** para gerar o instalador como artefato.

## Evolução proposta

| Fase | Idade mínima | XP mínimo |
|---|---:|---:|
| Filhote | 0 | 0 |
| Jovem | 24 horas | 30 |
| Adulto | 7 dias | 130 |

Idade e XP precisam ser alcançados. Crescimento não retrocede. Ações de cuidado concedem XP, vínculo e efeitos específicos; existem intervalos mínimos entre ações. O pet começa com uma entre três personalidades (curioso, tranquilo ou carinhoso). O tempo e o descanso continuam sendo considerados quando o aplicativo está fechado. Decaimento offline limitado; não há morte ou penalidade irreversível.

Esta curva de progressão precisa de validação com usuários e poderá ser rebalanceada.

## Demonstração web

```powershell
npm run demo
```

Abra http://127.0.0.1:4173/ui/demo.html . A demo simula um desktop; as integrações nativas são exclusivas do Electron. O botão de simulação passa um dia e executa cuidados reais pelo mesmo motor de evolução. O perfil da demonstração fica separado do perfil desktop.

Para exportar a demo em um HTML autocontido, use:

```powershell
node scripts/export-demo.cjs Ninho_Pet_Demo.html
```

## Arquitetura

- `core/engine.js`: regras determinísticas de idade, XP, humor, necessidades, cuidado e progressão. Utilizável tanto em Node quanto no navegador.
- `desktop/main.cjs`: processos, janela transparente, movimento, bandeja, preferências, detecção de inatividade, persistência e IPC.
- `desktop/preload.cjs`: ponte IPC restrita; isolamento de contexto e sandbox ativos.
- `ui/sprite.js`: renderização Canvas 2D, animações e três estágios de arte original.
- `ui/panel.js`, `panel.html`: painel de cuidados.
- `ui/demo.*`: demonstração interativa.
- `tests/engine.test.cjs`: testes automatizados, sem dependências de teste.

O MVP utiliza JavaScript e Canvas 2D sem React/PixiJS para reduzir dependências e manter a demo compartilhada; TypeScript, PixiJS e integração Win32 avançada podem entrar em etapas futuras.

## Dados locais e privacidade

O arquivo `pet.json` fica no diretório de dados de usuário do Electron (normalmente em `%APPDATA%\ninho-pet\` no Windows). Não há login, servidores, telemetria, pagamentos nem coleta do conteúdo da tela. Não apague a pasta se quiser manter o progresso. Renomear o pet não altera a idade.

## Testes e próximos passos

- Testes unitários: idade/XP, preservação de estágio, necessidades, descanso, ações, dados inválidos e preferências.
- Demonstração testada em navegador headless: ações, arraste, sete dias simulados, renomear e persistência.
- Integração de janelas deve ser validada em máquina Windows real: área de trabalho, bandeja, clique/arraste, múltiplos monitores, DPI, reinício, tela cheia.
- Ainda não há interação com o topo de janelas de outros aplicativos, detecção de aplicativos em tela cheia, sons, acessórios, inicialização automática ou atualização automática.

Próxima evolução: animações mais elaboradas, vínculo influenciando comportamento e reações, diário de memórias, objetos/brinquedos e integração com janelas via APIs nativas do Windows.
