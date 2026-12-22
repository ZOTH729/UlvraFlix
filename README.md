# UlvraFlix

Plataforma de streaming em desenvolvimento.

## Estado atual

Primeira fundação do projeto: interface web responsiva, catálogo demonstrativo e backend Flask para servir a aplicação.

A integração com provedores de conteúdo ainda não está implementada. Ela será adicionada depois da inspeção técnica do manifesto e da confirmação dos formatos e permissões disponíveis.

## Tecnologias

- Python + Flask
- HTML, CSS e JavaScript
- SQLite (etapa futura)

## Executar localmente

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python backend/app.py
```

Acesse http://127.0.0.1:9393.

## Estrutura

```text
backend/       servidor e API
frontend/      interface web
  assets/      imagens e ícones locais
  css/         estilos
  js/          comportamento da interface
tests/         testes
```

## Próximas etapas

1. Validar o contrato do provedor de conteúdo autorizado.
2. Implementar adaptador de catálogo.
3. Implementar reprodução com fontes compatíveis e autorizadas.
4. Adicionar contas, favoritos e histórico.
