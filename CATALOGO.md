# Automation Tools — Catálogo de Projetos

Repositório privado de utilitários, automações, integrações e ferramentas de produtividade.

## Catálogo

| Projeto | Descrição baseada nos arquivos | Estágio / observações |
|---|---|---|
| **AnotadorPerguntas** | Aplicação web para grupos de estudo: login Google, cadastro de perguntas por categoria, comentários, edição e remoção pelo autor, com Firebase Authentication e Firestore. | **Protótipo funcional condicionado à configuração Firebase** e validação das regras de acesso. |
| **agent-shopee** | API FastAPI para ETL diário de produtos, pedidos, anúncios, estoque e cupons; calcula KPIs, recomenda oportunidades, gera plano semanal e relatório mensal Markdown/PDF. | **Protótipo**; a documentação informa uso de dados mockados em parte do fluxo e endpoints de exemplo. |
| **GitHubLanguageTracker** | Aplicação Flask que consulta a API do GitHub, agrega linguagens dos repositórios e apresenta gráfico com Chart.js. | **Protótipo**; o código ainda precisa receber username/token por configuração segura e tratar erros/limites da API. |
| **audio_to_srt** | Ferramenta Python modular para transcrever áudio e gerar legendas SRT; contém módulos de transcrição, gravação, interface gráfica e escrita do arquivo. | **Em desenvolvimento**; depende de Whisper, PyTorch e FFmpeg e precisa de teste ponta a ponta. |
| **whats-bot** | Bot de WhatsApp com whatsapp-web.js, Express e Firebase Admin; inclui menu, controle de pedidos, resumo e confirmação. | **Protótipo integrado**; depende de sessão WhatsApp, credenciais Firebase e validação do fluxo completo. |
| **marketplace-ads-tracker** | Aplicação frontend React/Vite com componentes de interface, gráficos e dependência Appwrite. | **Em desenvolvimento**; escopo e integração precisam ser validados antes de classificar como concluído. |
| **abrir_winbox** | Utilitário Python/Windows para iniciar o WinBox com parâmetros de conexão fornecidos na execução. | **Ferramenta local / uso interno**; caminho do executável deve ser configurável e credenciais não devem ser registradas em código ou histórico. |

## Tecnologias identificadas

- **Python:** Flask, requests, Whisper, PyTorch, FFmpeg.
- **JavaScript:** Node.js, Express, whatsapp-web.js, React, Vite.
- **Serviços:** GitHub API, Firebase Authentication, Firestore, Firebase Admin, Appwrite.
- **Interface e visualização:** HTML, CSS, Chart.js e componentes React.

## Segurança e configuração

- Nunca incluir tokens pessoais, arquivos de service account, senhas ou sessões em commits.
- Usar variáveis de ambiente e arquivos locais ignorados pelo Git.
- Validar regras do Firebase/Appwrite e permissões dos endpoints.
- Ferramentas que interagem com contas ou serviços externos exigem credenciais próprias e configuração do ambiente.

## Critério de classificação

Os projetos são classificados como protótipos ou em desenvolvimento quando dependem de credenciais, serviços externos, configuração local ou testes de integração ainda não comprovados.
