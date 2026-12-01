# Protótipo

Primeira versão do Mapa de Leonida, feita como página do Claude em 30/11/2026.

- `index.html`: página única com o visualizador de blocos próprio, pinos, formulário, prints e filtros.
- Usa APIs da plataforma de páginas do Claude (`claude.use("db")`, `claude.use("assets")`) para guardar dados e prints. **Não roda fora dela** sem adaptação.
- Esperava os blocos em `tiles/`, no mesmo formato de `public/tiles/`.

Serve como referência visual e de comportamento para a v1.0 ([05-ux.md](../docs/05-ux.md)). Não é mantido.

Dados do protótipo: o botão "Copiar dados" gera o JSON que o importador da v1.0 aceita (US-15).
