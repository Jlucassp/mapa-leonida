-- Bucket dos prints e políticas de acesso aos arquivos (issue #8).
-- Explicação em docs/04-modelo-de-dados.md, seção Storage.

-- ---------------------------------------------------------------------------
-- Bucket privado "prints": até 5 MB por arquivo, só JPG, PNG e WebP (RN-04)
-- ---------------------------------------------------------------------------
-- Privado: os prints só abrem por URL assinada, de curta duração (ADR-0005).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('prints', 'prints', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

-- ---------------------------------------------------------------------------
-- Políticas: cada usuário só mexe na própria pasta
-- ---------------------------------------------------------------------------
-- Caminho dos arquivos: {owner_id}/{local_id}/{arquivo}, o mesmo de public.prints.caminho.
-- `storage.foldername('A/L/1.webp')` devolve {A,L}.
--
-- Para enviar (ou mover) um arquivo, a segunda pasta precisa ser um local do próprio
-- usuário. Para ver e apagar, basta a pasta ser dele: assim ele ainda consegue apagar um
-- arquivo cujo local já foi excluído.

create policy "prints: dono vê os próprios arquivos"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'prints'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "prints: dono envia para os próprios locais"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'prints'
    and array_length(storage.foldername(name), 1) = 2
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.locais l
      where l.id::text = (storage.foldername(name))[2] and l.owner_id = (select auth.uid())
    )
  );

create policy "prints: dono altera os próprios arquivos"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'prints'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'prints'
    and array_length(storage.foldername(name), 1) = 2
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.locais l
      where l.id::text = (storage.foldername(name))[2] and l.owner_id = (select auth.uid())
    )
  );

create policy "prints: dono apaga os próprios arquivos"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'prints'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
