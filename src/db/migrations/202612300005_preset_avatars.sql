alter table public.profiles
  drop constraint if exists profiles_avatar_check,
  add constraint profiles_avatar_check check (
    avatar in (
      'jade', 'indigo', 'gold', 'rose', 'sky', 'plum',
      'phil-hellmuth', 'doyle-brunson', 'daniel-negreanu', 'phil-ivey',
      'tom-dwan', 'garrett-adelstein', 'patrik-antonius', 'nik-airball',
      'barack-obama', 'donald-trump', 'xi-jinping', 'vladimir-putin',
      'lee-kuan-yew', 'lee-hsien-loong', 'lawrence-wong', 'k-j-u',
      'slowpoke', 'pikachu', 'gengar', 'snorlax',
      'charizard', 'psyduck', 'eevee', 'mewtwo'
    )
  );
