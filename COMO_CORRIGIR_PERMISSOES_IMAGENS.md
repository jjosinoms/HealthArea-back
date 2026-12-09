# Como Corrigir Permissões de Imagens no Google Drive

## Situação Atual

Você já liberou a pasta do Google Drive para qualquer pessoa visualizar. Isso é ótimo! Porém, para que as imagens apareçam diretamente no blog (em tags `<img>`), cada arquivo individual também precisa ter permissão pública.

## Solução Automática (Recomendado)

### Para Novos Uploads
O sistema já configura automaticamente permissão pública para cada nova imagem enviada. Não é necessário fazer nada manualmente.

### Para Imagens Já Enviadas

Execute o script de correção para garantir que todas as imagens já enviadas tenham permissão pública:

```bash
cd psicologia_BACK2025
npx ts-node scripts/fix-drive-permissions.ts
```

Este script irá:
1. ✅ Listar todas as imagens na pasta do blog
2. ✅ Verificar quais já têm permissão pública
3. ✅ Adicionar permissão pública nas que não têm
4. ✅ Mostrar um resumo do que foi feito

## Solução Manual

Se preferir fazer manualmente ou se o script não funcionar:

1. **Acesse a pasta no Google Drive:**
   - https://drive.google.com/drive/u/1/folders/1VZZlIHrz0owxi0a1a7ByZX8AglKvsRQm

2. **Para cada imagem:**
   - Clique com o botão direito na imagem
   - Selecione **"Compartilhar"**
   - Clique em **"Alterar para qualquer pessoa com o link"**
   - Certifique-se de que está como **"Visualizador"**
   - Clique em **"Concluído"**

3. **Repita para todas as imagens** que não estão aparecendo

## Verificação

Após corrigir as permissões:

1. **Teste a URL diretamente no navegador:**
   - Copie o File ID da URL (ex: `1531J6aku9tShPfFUqTEOynb0IYAn2wvc`)
   - Teste: `https://drive.google.com/thumbnail?id=1531J6aku9tShPfFUqTEOynb0IYAn2wvc&sz=w1920`
   - Se a imagem aparecer, está funcionando!

2. **Recarregue a página do blog:**
   - As imagens devem aparecer no preview e nos cards

## Importante

- ⚠️ Mesmo com a pasta pública, cada arquivo precisa de permissão individual
- ✅ Novos uploads já configuram permissão automaticamente
- 🔄 Pode levar alguns segundos para o Google Drive aplicar as permissões
- 📝 O sistema tenta 3 formatos diferentes de URL automaticamente se um falhar

## Próximos Passos

1. Execute o script de correção para imagens existentes
2. Teste fazendo um novo upload
3. Verifique se as imagens aparecem no preview
4. Se ainda não funcionar, verifique os logs do servidor

