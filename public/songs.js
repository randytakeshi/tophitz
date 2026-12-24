// The song list. To add a song, copy a line and change it.
//   year  = the year it peaked on the Billboard Hot 100.
//           For Broadway, movie musicals and TV themes: the year the show or film premiered.
//   yt    = the 11 characters after "watch?v=" in the YouTube link.
//   start = (optional) seconds to skip at the beginning, for videos with a long intro.
//   from  = (optional) the show or film, shown at the reveal.
export const CATEGORIES = [
  ['pop', 'Pop'], ['rock', 'Rock'], ['country', 'Country'], ['rap', 'Rap'],
  ['edm', 'EDM'], ['kpop', 'K-Pop'], ['love', 'Love songs'],
  ['broadway', 'Broadway'], ['movie', 'Musical movies'], ['tv', 'TV themes'],
];

export const SONGS = [
  { yt: 'hwZNL7QVJjE', year: 1961, title: 'Stand by Me', artist: 'Ben E. King', cats: ['pop', 'love'] },
  { yt: 'zlCT2VZf7ag', year: 1965, title: 'My Girl', artist: 'The Temptations', cats: ['pop', 'love'] },
  { yt: '1vrEljMfXYo', year: 1971, title: 'Take Me Home, Country Roads', artist: 'John Denver', cats: ['country'] },
  { yt: 'Ixrje2rXLMA', year: 1974, title: 'Jolene', artist: 'Dolly Parton', cats: ['country'] },
  { yt: '9BOEb4ZN_jw', year: 1974, title: 'Happy Days', artist: 'Pratt & McClain', cats: ['tv'], from: 'Happy Days' },
  { yt: 'xFrGuyw1V8s', year: 1977, title: 'Dancing Queen', artist: 'ABBA', cats: ['pop'] },
  { yt: 'fNFzfwLM72c', year: 1978, title: "Stayin' Alive", artist: 'Bee Gees', cats: ['pop'] },
  { yt: '7oKPYe53h78', year: 1978, title: "You're the One That I Want", artist: 'John Travolta & Olivia Newton-John', cats: ['movie', 'pop', 'love'], from: 'Grease' },
  { yt: '6dYWe1c3OyU', year: 1979, title: 'I Will Survive', artist: 'Gloria Gaynor', cats: ['pop'] },
  { yt: 'UbxUSsFXYo4', year: 1981, title: '9 to 5', artist: 'Dolly Parton', cats: ['country', 'pop'] },
  { yt: '1k8craCGpgs', year: 1981, title: "Don't Stop Believin'", artist: 'Journey', cats: ['rock'] },
  { yt: 'bfy8EJAPmT4', year: 1982, title: 'Where Everybody Knows Your Name', artist: 'Gary Portnoy', cats: ['tv'], from: 'Cheers' },
  { yt: 'FTQbiNvZqaY', year: 1983, title: 'Africa', artist: 'Toto', cats: ['rock', 'pop'] },
  { yt: 'Zi_XLOBDo_Y', year: 1983, title: 'Billie Jean', artist: 'Michael Jackson', cats: ['pop'] },
  { yt: 'VdQY7BusJNU', year: 1984, title: 'Time After Time', artist: 'Cyndi Lauper', cats: ['pop', 'love'] },
  { yt: 'djV11Xbc914', year: 1985, title: 'Take On Me', artist: 'a-ha', cats: ['pop'] },
  { yt: 'lDK9QqIzhwk', year: 1987, title: "Livin' on a Prayer", artist: 'Bon Jovi', cats: ['rock'] },
  { yt: 'otCpCn0l4Wo', year: 1990, title: "U Can't Touch This", artist: 'MC Hammer', cats: ['rap'] },
  { yt: 'KpUH7Q8cVio', year: 1990, title: 'The Fresh Prince of Bel-Air', artist: 'DJ Jazzy Jeff & The Fresh Prince', cats: ['tv', 'rap'], from: 'The Fresh Prince of Bel-Air' },
  { yt: 'hTWKbfoikeg', year: 1992, title: 'Smells Like Teen Spirit', artist: 'Nirvana', cats: ['rock'] },
  { yt: '3JWTaaS7LdU', year: 1992, title: 'I Will Always Love You', artist: 'Whitney Houston', cats: ['pop', 'love'] },
  { yt: 'q-9kPks0IfE', year: 1994, title: "I'll Be There for You", artist: 'The Rembrandts', cats: ['tv', 'rock'], from: 'Friends' },
  { yt: 'fPO76Jlnz6c', year: 1995, title: "Gangsta's Paradise", artist: 'Coolio feat. L.V.', cats: ['rap'] },
  { yt: 'I6yPSeDlcrI', year: 1996, title: 'Seasons of Love', artist: 'Original Broadway Cast', cats: ['broadway'], from: 'Rent' },
  { yt: '4fndeDfaWCg', year: 1999, title: 'I Want It That Way', artist: 'Backstreet Boys', cats: ['pop', 'love'] },
  { yt: '_Yhyp-_hX2s', year: 2002, title: 'Lose Yourself', artist: 'Eminem', cats: ['rap'] },
  { yt: 'PWgvGjAhvIw', year: 2003, title: 'Hey Ya!', artist: 'Outkast', cats: ['pop', 'rap'] },
  { yt: 'I54UGwlrICw', year: 2003, title: 'Defying Gravity', artist: 'Idina Menzel & Kristin Chenoweth', cats: ['broadway'], from: 'Wicked' },
  { yt: 'WaSy8yy-mr8', year: 2007, title: 'Before He Cheats', artist: 'Carrie Underwood', cats: ['country'] },
  { yt: '8xg3vE8Ie_E', year: 2009, title: 'Love Story', artist: 'Taylor Swift', cats: ['country', 'love', 'pop'] },
  { yt: '9bZkp7q19f0', year: 2012, title: 'Gangnam Style', artist: 'PSY', cats: ['kpop'] },
  { yt: 'IcrbM1l_BoI', year: 2013, title: 'Wake Me Up', artist: 'Avicii', cats: ['edm'] },
  { yt: 'L0MK7qz13bU', year: 2013, title: 'Let It Go', artist: 'Idina Menzel', cats: ['movie'], from: 'Frozen' },
  { yt: 'Ic7NqP_YGlg', year: 2015, title: 'My Shot', artist: 'Lin-Manuel Miranda & Original Broadway Cast', cats: ['broadway', 'rap'], from: 'Hamilton' },
  { yt: 'PT2_F-1esPk', year: 2016, title: 'Closer', artist: 'The Chainsmokers feat. Halsey', cats: ['edm', 'pop'] },
  { yt: 'CjxugyZCfuw', year: 2017, title: 'This Is Me', artist: 'Keala Settle & The Greatest Showman Cast', cats: ['movie'], from: 'The Greatest Showman' },
  { yt: 'r7qovpFAGrQ', year: 2019, title: 'Old Town Road', artist: 'Lil Nas X feat. Billy Ray Cyrus', cats: ['country', 'rap'] },
  { yt: 'gdZLi9oWNZg', year: 2020, title: 'Dynamite', artist: 'BTS', cats: ['kpop', 'pop'] },
  { yt: '4NRXx6U8ABQ', year: 2020, title: 'Blinding Lights', artist: 'The Weeknd', cats: ['pop'] },
  { yt: 'G7KNmW9a75Y', year: 2023, title: 'Flowers', artist: 'Miley Cyrus', cats: ['pop'] },
];

// What the team has to name besides the song. Shows and movies count instead of the artist.
export function askFor(song) {
  if (song.from) {
    if (song.cats.includes('tv')) return { kind: 'TV theme', what: 'TV show', answer: song.from };
    if (song.cats.includes('broadway')) return { kind: 'Broadway', what: 'Broadway show', answer: song.from };
    if (song.cats.includes('movie')) return { kind: 'Musical movie', what: 'movie', answer: song.from };
  }
  return { kind: null, what: 'artist', answer: song.artist };
}
