alter table public.profiles
  drop constraint if exists profiles_avatar_check,
  add constraint profiles_avatar_check check (
    avatar in (
      'jade', 'indigo', 'gold', 'rose', 'sky', 'plum',
      'phil-hellmuth', 'doyle-brunson', 'daniel-negreanu', 'phil-ivey',
      'brad-owen', 'tom-dwan', 'maria-ho', 'rampage',
      'barack-obama', 'donald-trump', 'xi-jinping', 'narendra-modi',
      'emmanuel-macron', 'volodymyr-zelenskyy', 'angela-merkel', 'vladimir-putin',
      'slowpoke', 'pikachu', 'gengar', 'snorlax',
      'charizard', 'psyduck', 'eevee', 'mewtwo'
    )
  );
