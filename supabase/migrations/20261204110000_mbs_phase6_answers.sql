-- Rafa's answer on the Phase 6 approval (D-100): a new member starts with one
-- post, their introduction, in "Apresentações"; the team approves it and the
-- forum opens up. '' in the panel lets new members post anywhere.
insert into mbs.app_settings (key, value) values ('forum_first_post_area', '"apresentacoes"')
on conflict (key) do nothing;

-- The contact page gets the contact e-mail (only while it has the seed text).
update mbs.posts
set body = '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Fale com a equipe pelo e-mail falecom@madebysweden.com.br ou pelo Instagram @madebysweden.br."}]}]}'::jsonb,
  body_text = 'Fale com a equipe pelo e-mail falecom@madebysweden.com.br ou pelo Instagram @madebysweden.br.'
where type = 'page' and slug = 'contato'
  and body_text = 'Fale com a equipe pelo Instagram @madebysweden.br. O e-mail de contato entra antes do lançamento.';
