import { useState, useRef, useEffect } from 'react'
import { Search, Play, Pause, Download, Music, XCircle, Loader2, Volume2, SkipBack, SkipForward, Library, Home, Heart, LayoutGrid, List, SlidersHorizontal, Clock, TrendingUp, Trash2 } from 'lucide-react'
import { Capacitor } from '@capacitor/core'
import { Filesystem, Directory } from '@capacitor/filesystem'

// Saat di Android (APK), gunakan IP lokal PC. Saat di browser, gunakan localhost.
const API_URL = Capacitor.isNativePlatform()
  ? 'http://192.168.1.3:3001/api'   // ← IP WiFi PC Anda
  : 'http://localhost:3001/api'

function useDebounce(value, delay) {
  const [debouncedValue, setDebouncedValue] = useState(value);
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debouncedValue;
}

function formatTime(seconds) {
  if (isNaN(seconds)) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

const EQ_PRESETS = {
  'Normal': [0, 0, 0, 0, 0],
  'Bass Boost': [6, 4, 0, 0, 0],
  'Rock': [5, 3, -1, 3, 5],
  'Acoustic': [2, 1, 2, 3, 2],
  'Electronic': [4, 3, -2, 2, 4],
  'Vocal': [-1, -1, 4, 3, 1]
};
const EQ_FREQUENCIES = [60, 230, 910, 3600, 14000];
const EQ_LABELS = ['Sub', 'Bass', 'Mid', 'Pres', 'Air'];

function App() {
  const [activeTab, setActiveTab] = useState('home'); 
  const [viewMode, setViewMode] = useState('grid');
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 300);
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  
  const [currentSong, setCurrentSong] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [loadingSongId, setLoadingSongId] = useState(null);
  
  const [downloadMsg, setDownloadMsg] = useState('');
  const [showDonateModal, setShowDonateModal] = useState(false);
  const [pendingSong, setPendingSong] = useState(null);
  
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  
  // Toast notification
  const [toast, setToast] = useState(null); // { message, type: 'error'|'warning'|'info' }
  const showToast = (message, type = 'error', duration = 5000) => {
    setToast({ message, type });
    setTimeout(() => setToast(null), duration);
  };

  // Equalizer States
  const [showEQModal, setShowEQModal] = useState(false);
  const [eqBands, setEqBands] = useState([0, 0, 0, 0, 0]);
  const [activePreset, setActivePreset] = useState('Normal');

  const [searchHistory, setSearchHistory] = useState([]);
  const [downloadHistory, setDownloadHistory] = useState([]);
  const [recentSongs, setRecentSongs] = useState([]);
  const [trendingSongs, setTrendingSongs] = useState([]);
  const [trendingLoading, setTrendingLoading] = useState(false);

  const audioRef = useRef(new Audio());
  const audioCtxRef = useRef(null);
  const filtersRef = useRef([]);

  useEffect(() => {
    const dHist = JSON.parse(localStorage.getItem('vibe_downloads') || '[]');
    const rHist = JSON.parse(localStorage.getItem('vibe_recent') || '[]');
    const savedView = localStorage.getItem('vibe_view_mode') || 'grid';
    const savedEq = JSON.parse(localStorage.getItem('vibe_eq') || '[0,0,0,0,0]');
    const sHist = JSON.parse(localStorage.getItem('vibe_search_history') || '[]');
    
    setDownloadHistory(dHist);
    setRecentSongs(rHist);
    setViewMode(savedView);
    setEqBands(savedEq);
    setSearchHistory(sHist);
    
    // Check if saved preset matches
    const presetName = Object.keys(EQ_PRESETS).find(key => JSON.stringify(EQ_PRESETS[key]) === JSON.stringify(savedEq)) || 'Custom';
    setActivePreset(presetName);
  }, []);

  // Re-fetch trending whenever user opens search tab
  useEffect(() => {
    if (activeTab === 'search' && !trendingLoading) {
      setTrendingLoading(true);
      fetch(`${API_URL}/trending`)
        .then(r => r.json())
        .then(data => { if (Array.isArray(data) && data.length > 0) setTrendingSongs(data); })
        .catch(console.error)
        .finally(() => setTrendingLoading(false));
    }
  }, [activeTab]);

  const handleSetViewMode = (mode) => {
    setViewMode(mode);
    localStorage.setItem('vibe_view_mode', mode);
  };

  const clearSearchHistory = () => {
    setSearchHistory([]);
    localStorage.removeItem('vibe_search_history');
  };

  const clearDownloadHistory = () => {
    setDownloadHistory([]);
    localStorage.removeItem('vibe_downloads');
  };

  const clearRecentSongs = () => {
    setRecentSongs([]);
    localStorage.removeItem('vibe_recent');
  };

  const saveToLibrary = (key, item, list, setList) => {
    const newList = [item, ...list.filter(i => i.videoId !== item.videoId)].slice(0, 50);
    setList(newList);
    localStorage.setItem(key, JSON.stringify(newList));
  };

  useEffect(() => {
    const audio = audioRef.current;
    audio.crossOrigin = 'anonymous'; // Important for Web Audio API
    
    const updateTime = () => setCurrentTime(audio.currentTime);
    const updateDuration = () => setDuration(audio.duration);
    const handleEnd = () => setIsPlaying(false);
    
    audio.addEventListener('timeupdate', updateTime);
    audio.addEventListener('loadedmetadata', updateDuration);
    audio.addEventListener('ended', handleEnd);
    
    return () => {
      audio.removeEventListener('timeupdate', updateTime);
      audio.removeEventListener('loadedmetadata', updateDuration);
      audio.removeEventListener('ended', handleEnd);
      audio.pause();
    };
  }, []);

  // Web Audio Context Initialization
  const initAudioContext = () => {
    if (audioCtxRef.current) {
      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume();
      }
      return;
    }
    
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioContext();
    audioCtxRef.current = ctx;

    const source = ctx.createMediaElementSource(audioRef.current);
    
    const filters = EQ_FREQUENCIES.map(freq => {
      const filter = ctx.createBiquadFilter();
      filter.type = 'peaking';
      filter.frequency.value = freq;
      filter.Q.value = 1.2;
      return filter;
    });
    
    // Chain: source -> filter0 -> ... -> destination
    source.connect(filters[0]);
    for (let i = 0; i < filters.length - 1; i++) {
      filters[i].connect(filters[i+1]);
    }
    filters[filters.length - 1].connect(ctx.destination);
    
    filtersRef.current = filters;
    
    // Apply initial state
    filters.forEach((f, i) => {
      f.gain.value = eqBands[i];
    });
  };

  // Update Filters when eqBands change
  useEffect(() => {
    if (filtersRef.current.length > 0) {
      filtersRef.current.forEach((f, i) => {
        f.gain.value = eqBands[i];
      });
    }
    localStorage.setItem('vibe_eq', JSON.stringify(eqBands));
  }, [eqBands]);

  const handleEqChange = (index, value) => {
    const newBands = [...eqBands];
    newBands[index] = Number(value);
    setEqBands(newBands);
    setActivePreset('Custom');
  };

  const applyPreset = (presetName) => {
    setActivePreset(presetName);
    setEqBands([...EQ_PRESETS[presetName]]);
  };

  // Suggestions
  useEffect(() => {
    if (debouncedQuery.trim().length > 0 && activeTab === 'search' && isTyping) {
      fetch(`${API_URL}/suggestions?q=${encodeURIComponent(debouncedQuery)}`)
        .then(r => r.json())
        .then(data => {
           setSuggestions(data);
           setShowSuggestions(true);
        })
        .catch(console.error);
    } else {
      setSuggestions([]);
      setShowSuggestions(false);
    }
  }, [debouncedQuery, activeTab, isTyping]);

  const handleSearch = async (e, searchQuery = query) => {
    if (e) e.preventDefault();
    if (!searchQuery) return;
    
    setIsTyping(false);
    setQuery(searchQuery);
    setShowSuggestions(false);
    setLoading(true);
    
    if (searchQuery.trim()) {
      const newHistory = [searchQuery, ...searchHistory.filter(q => q.toLowerCase() !== searchQuery.toLowerCase())].slice(0, 10);
      setSearchHistory(newHistory);
      localStorage.setItem('vibe_search_history', JSON.stringify(newHistory));
    }

    try {
      const res = await fetch(`${API_URL}/search?q=${encodeURIComponent(searchQuery)}`);
      const data = await res.json();
      setResults(data);
    } catch (err) {
      console.error(err);
      alert("Gagal mencari lagu.");
    }
    setLoading(false);
  };

  const togglePlayPause = () => {
    initAudioContext(); // Ensure context is running
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play();
      setIsPlaying(true);
    }
  };

  const handlePlay = async (song) => {
    initAudioContext();
    if (!song.videoId) {
      showToast(`Tidak bisa memutar ${song.type || 'Album/Playlist'} langsung. Pilih lagu tunggal.`, 'warning');
      return;
    }
    
    if (currentSong?.videoId === song.videoId) {
      togglePlayPause();
      return;
    }
    
    setCurrentSong(song);
    setIsPlaying(false);
    setLoadingSongId(song.videoId);
    saveToLibrary('vibe_recent', song, recentSongs, setRecentSongs);

    try {
      // Directly set src to stream URL — backend now proxies audio directly
      const streamUrl = `${API_URL}/stream?id=${song.videoId}`;
      
      // Test if stream is available first (HEAD-like check via small fetch)
      const check = await fetch(streamUrl, { signal: AbortSignal.timeout(15000) });
      if (!check.ok) {
        const errText = await check.text();
        const isRateLimit = errText.toLowerCase().includes('rate') || errText.includes('429') || errText.toLowerCase().includes('sign in');
        showToast(
          isRateLimit
            ? '⚠️ Terlalu banyak permintaan ke YouTube. Tunggu beberapa menit sebelum memutar lagi.'
            : 'Gagal memutar lagu. Coba lagi nanti.',
          isRateLimit ? 'warning' : 'error',
          8000
        );
        setCurrentSong(null);
        return;
      }
      // Stream is OK — set src directly
      audioRef.current.src = streamUrl;
      audioRef.current.volume = volume;
      await audioRef.current.play();
      setIsPlaying(true);
    } catch (err) {
      console.error(err);
      showToast('Gagal memutar lagu. Periksa koneksi internet Anda.', 'error');
    } finally {
      setLoadingSongId(null);
    }
  };

  const executeDownload = async (song) => {
    if (!song.videoId) {
      showToast(`Mengunduh ${song.type || 'Album/Playlist'} sekaligus belum didukung.`, 'warning');
      return;
    }
    
    setDownloadMsg(`Mengunduh ${song.name}...`);
    try {
      const isNative = Capacitor.isNativePlatform();
      const downloadUrl = `${API_URL}/download?id=${song.videoId}&title=${encodeURIComponent(song.name)}`;
      saveToLibrary('vibe_downloads', song, downloadHistory, setDownloadHistory);

      if (isNative) {
        const res = await fetch(downloadUrl);
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          if (res.status === 500) {
            showToast('⚠️ Terlalu banyak unduhan ke YouTube. Tunggu beberapa menit.', 'warning', 8000);
          }
          setDownloadMsg('');
          return;
        }
        const blob = await res.blob();
        const reader = new FileReader();
        reader.readAsDataURL(blob);
        reader.onloadend = async () => {
          const base64data = reader.result.split(',')[1];
          try {
            await Filesystem.writeFile({
              path: `Download/Mp3 Music Downloader/${song.name}.mp3`,
              data: base64data,
              directory: Directory.ExternalStorage,
              recursive: true
            });
            setDownloadMsg(`Disimpan ke folder Download/Mp3 Music Downloader!`);
          } catch(e) {
             setDownloadMsg(`Gagal menyimpan file.`);
          }
        };
      } else {
        const res = await fetch(downloadUrl);
        if (!res.ok) {
          const text = await res.text();
          if (res.status === 500 && (text.includes('rate') || text.includes('429') || text.includes('sign in'))) {
            showToast('⚠️ YouTube membatasi unduhan. Terlalu banyak permintaan! Tunggu beberapa menit.', 'warning', 8000);
          } else {
            showToast('Gagal mengunduh lagu. Coba lagi nanti.', 'error');
          }
          setDownloadMsg('');
          return;
        }
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = url;
        a.download = `${song.name}.mp3`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        
        setDownloadMsg('Unduhan Selesai! ✅');
        setTimeout(() => setDownloadMsg(''), 4000);
      }
    } catch (err) {
      showToast('Gagal mengunduh. Periksa koneksi internet Anda.', 'error');
      setDownloadMsg('');
    }
  };

  const handleDownload = (song) => {
    if (Math.random() < 0.3) {
      setPendingSong(song);
      setShowDonateModal(true);
    } else {
      executeDownload(song);
    }
  };

  const handleSeek = (e) => {
    const val = Number(e.target.value);
    audioRef.current.currentTime = val;
    setCurrentTime(val);
  };

  const handleVolume = (e) => {
    const val = Number(e.target.value);
    audioRef.current.volume = val;
    setVolume(val);
  };

  const renderSongList = (list) => {
    if (list.length === 0) return <div className="empty-state">Belum ada lagu.</div>;
    return (
      <div className={`results-list ${viewMode}`}>
        {list.map((song, index) => (
          <div className={`song-card fade-in ${currentSong?.videoId === song.videoId ? 'playing' : ''}`} key={song.videoId + index} style={{ animationDelay: `${Math.min(0.05 * index, 1)}s` }}>
            {song.thumbnails?.[0]?.url ? (
               <img src={song.thumbnails[0].url} alt={song.name} className="song-thumb" loading="lazy" />
            ) : (
               <div className="song-thumb" style={{ background: '#334155', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                 <Music color="#94a3b8" />
               </div>
            )}
           
            <div className="song-info">
              <div className="song-title" title={song.name}>
                {song.name}
                {song.type && song.type !== 'SONG' && song.type !== 'VIDEO' && (
                  <span style={{ fontSize: '0.65rem', background: 'var(--accent-color)', color: '#000', padding: '2px 6px', borderRadius: '4px', marginLeft: '6px', fontWeight: 'bold' }}>
                    {song.type}
                  </span>
                )}
              </div>
              <div className="song-artist">{song.artist?.name || (song.artists && song.artists.map(a => a.name).join(', '))}</div>
            </div>
            
            <div className="song-actions">
              <button className="action-btn" title="Putar" onClick={() => handlePlay(song)}>
                {loadingSongId === song.videoId ? (
                  <Loader2 size={20} className="animate-spin" />
                ) : currentSong?.videoId === song.videoId && isPlaying ? (
                  <Pause size={20} />
                ) : (
                  <Play size={20} style={{ marginLeft: '2px' }} />
                )}
              </button>
              <button className="action-btn" title="Unduh MP3" onClick={() => handleDownload(song)}>
                <Download size={20} />
              </button>
            </div>
          </div>
        ))}
      </div>
    );
  };

  const ViewToggle = () => (
    <div className="view-toggle">
      <button className={`toggle-btn ${viewMode === 'grid' ? 'active' : ''}`} onClick={() => handleSetViewMode('grid')} title="Tampilan Grid">
        <LayoutGrid size={18} />
      </button>
      <button className={`toggle-btn ${viewMode === 'list' ? 'active' : ''}`} onClick={() => handleSetViewMode('list')} title="Tampilan Baris">
        <List size={18} />
      </button>
    </div>
  );

  return (
    <div className="app-layout" onClick={() => setShowSuggestions(false)}>
      
      {/* Sidebar / Mobile Nav */}
      <nav className="sidebar">
        <div className="brand">
          <Music color="var(--accent-color)" size={32} />
          <h1>Mp3 Music Downloader</h1>
        </div>
        
        <div className="nav-links">
          <div className={`nav-item ${activeTab === 'home' ? 'active' : ''}`} onClick={() => setActiveTab('home')}>
            <Home size={24} /> <span>Beranda</span>
          </div>
          <div className={`nav-item ${activeTab === 'search' ? 'active' : ''}`} onClick={() => setActiveTab('search')}>
            <Search size={24} /> <span>Pencarian</span>
          </div>
          <div className={`nav-item ${activeTab === 'library' ? 'active' : ''}`} onClick={() => setActiveTab('library')}>
            <Library size={24} /> <span>Koleksi Saya</span>
          </div>
        </div>
      </nav>

      {/* Main Content Area */}
      <main className="main-content">
        {downloadMsg && (
          <div className="download-status fade-in" style={{ marginBottom: '1.5rem' }}>{downloadMsg}</div>
        )}

        {/* HOME VIEW */}
        {activeTab === 'home' && (
          <div className="fade-in">
            <h2 className="page-title">Selamat Datang!</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem' }}>Dengarkan lagu favoritmu dengan kualitas terbaik.</p>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3 style={{ fontSize: '1.2rem' }}>Rekomendasi / Terakhir Diputar</h3>
              <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                {recentSongs.length > 0 && (
                  <button 
                    onClick={clearRecentSongs}
                    style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.8rem', transition: 'color 0.2s' }}
                    onMouseOver={e => e.currentTarget.style.color = 'var(--danger-color)'}
                    onMouseOut={e => e.currentTarget.style.color = 'var(--text-secondary)'}
                  >
                    <Trash2 size={14} /> Hapus Riwayat
                  </button>
                )}
                <ViewToggle />
              </div>
            </div>
            {recentSongs.length > 0 ? renderSongList(recentSongs.slice(0, 20)) : <div className="empty-state">Mulai cari dan putar lagu untuk melihat riwayat.</div>}
          </div>
        )}

        {/* SEARCH VIEW */}
        {activeTab === 'search' && (
          <div className="fade-in" onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <h2 className="page-title">Pencarian</h2>
                <div className="search-wrapper">
                  <form className="search-container" onSubmit={handleSearch}>
                    <Search size={20} color="var(--text-secondary)" />
                    <input 
                      type="text" 
                      className="search-input" 
                      placeholder="Artis, lagu, atau podcast..." 
                      value={query}
                      onChange={(e) => {
                        setQuery(e.target.value);
                        setIsTyping(true);
                      }}
                      onFocus={() => { if(suggestions.length > 0) setShowSuggestions(true) }}
                    />
                    <button type="submit" className="search-btn" disabled={loading}>
                      {loading ? <Loader2 className="animate-spin" /> : "Cari"}
                    </button>
                  </form>

                  {showSuggestions && suggestions.length > 0 && (
                    <div className="suggestions-dropdown fade-in">
                      {suggestions.map((s, i) => (
                        <div key={i} className="suggestion-item" onClick={() => handleSearch(null, s)}>
                          <Search size={14} style={{ display: 'inline', marginRight: '10px', color: '#b3b3b3' }}/>
                          {s}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div style={{ marginTop: '0.5rem' }}>
                {results.length > 0 && <ViewToggle />}
              </div>
            </div>

            {!query && results.length === 0 && (
              <div className="search-defaults fade-in" style={{ marginTop: '2.5rem' }}>
                {searchHistory.length > 0 && (
                  <div className="search-history-section">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                      <h3 style={{ fontSize: '1.05rem', color: 'var(--text-secondary)' }}>Riwayat Pencarian Anda</h3>
                      <button 
                        onClick={clearSearchHistory}
                        style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.8rem', transition: 'color 0.2s' }}
                        onMouseOver={e => e.currentTarget.style.color = 'var(--danger-color)'}
                        onMouseOut={e => e.currentTarget.style.color = 'var(--text-secondary)'}
                      >
                        <Trash2 size={14} /> Hapus Semua
                      </button>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                      {searchHistory.map((h, i) => (
                        <button key={i} className="history-pill" onClick={() => handleSearch(null, h)}>
                          <Clock size={14} /> {h}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                
                <div className="trending-section" style={{ marginTop: '2.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
                    <TrendingUp size={20} color="var(--accent-color)" />
                    <h3 style={{ fontSize: '1.05rem', color: 'var(--text-primary)' }}>Sedang Viral Sekarang 🔥</h3>
                  </div>
                  {trendingLoading ? (
                    <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
                      <Loader2 className="animate-spin" size={28} style={{ margin: '0 auto' }} />
                      <p style={{ marginTop: '0.75rem' }}>Memuat lagu trending...</p>
                    </div>
                  ) : trendingSongs.length > 0 ? (
                    renderSongList(trendingSongs)
                  ) : (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                      {['Lagu Viral TikTok', 'Pop Indonesia 2024', 'Acoustic Chill', 'EDM Workout', 'Lagu Galau'].map((trend, i) => (
                        <button key={i} className="trend-pill" onClick={() => handleSearch(null, trend)}>
                          <TrendingUp size={14} /> {trend}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {results.length > 0 ? renderSongList(results) : (!loading && query && <div className="empty-state">Hasil akan muncul di sini</div>)}
          </div>
        )}

        {/* LIBRARY VIEW */}
        {activeTab === 'library' && (
          <div className="fade-in">
            <h2 className="page-title">Koleksi Saya</h2>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '1.5rem 0 1rem' }}>
              <h3 style={{ fontSize: '1.2rem', color: 'var(--text-secondary)' }}>Riwayat Unduhan MP3</h3>
              <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                {downloadHistory.length > 0 && (
                  <button 
                    onClick={clearDownloadHistory}
                    style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.8rem', transition: 'color 0.2s' }}
                    onMouseOver={e => e.currentTarget.style.color = 'var(--danger-color)'}
                    onMouseOut={e => e.currentTarget.style.color = 'var(--text-secondary)'}
                  >
                    <Trash2 size={14} /> Hapus Semua
                  </button>
                )}
                <ViewToggle />
              </div>
            </div>
            
            {downloadHistory.length > 0 ? renderSongList(downloadHistory) : <div className="empty-state">Belum ada unduhan.</div>}
          </div>
        )}
      </main>

      {/* Advanced Full Bottom Player */}
      {currentSong && (
        <div className="bottom-player fade-in" onClick={e => e.stopPropagation()}>
          <div className="player-main">
            
            <div className="player-info">
               {currentSong.thumbnails?.[0]?.url ? (
                 <img src={currentSong.thumbnails[0].url} alt={currentSong.name} className="player-thumb" />
               ) : (
                 <div className="player-thumb" style={{ background: '#334155', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Music color="#94a3b8" />
                 </div>
               )}
              <div style={{ overflow: 'hidden' }}>
                <div className="song-title" style={{ fontSize: '0.9rem' }}>{currentSong.name}</div>
                <div className="song-artist" style={{ fontSize: '0.75rem' }}>
                  {currentSong.artist?.name || (currentSong.artists && currentSong.artists.map(a => a.name).join(', '))}
                </div>
              </div>
            </div>
            
            <div className="player-controls-container">
              <div className="player-controls">
                <button className="control-btn" title="Sebelumnya"><SkipBack size={20} /></button>
                <button className="play-btn" title={isPlaying ? "Jeda" : "Putar"} onClick={togglePlayPause}>
                   {isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" style={{ marginLeft: '2px' }}/>}
                </button>
                <button className="control-btn" title="Selanjutnya"><SkipForward size={20} /></button>
              </div>
              <div className="progress-container">
                <span>{formatTime(currentTime)}</span>
                <input 
                  type="range" 
                  title="Progres Lagu"
                  min="0" max={duration || 100} 
                  value={currentTime || 0} 
                  onChange={handleSeek}
                />
                <span>{formatTime(duration)}</span>
              </div>
            </div>

            <div className="player-extra">
              <button 
                className={`control-btn ${showEQModal ? 'active-text' : ''}`} 
                title="Equalizer"
                onClick={() => setShowEQModal(true)}
                style={{ marginRight: '1rem' }}
              >
                <SlidersHorizontal size={18} color={showEQModal ? 'var(--accent-color)' : 'var(--text-secondary)'} />
              </button>
              
              <Volume2 size={18} color="var(--text-secondary)" />
              <input 
                type="range" 
                className="volume-slider" 
                title="Volume"
                min="0" max="1" step="0.01" 
                value={volume} onChange={handleVolume}
              />
            </div>
            
          </div>
        </div>
      )}

      {/* Equalizer Modal */}
      {showEQModal && (
        <div className="modal-overlay" onClick={() => setShowEQModal(false)}>
          <div className="modal-content fade-in eq-modal" onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <SlidersHorizontal size={24} color="var(--accent-color)" />
                <h2 style={{ fontSize: '1.4rem', margin: 0 }}>Equalizer</h2>
              </div>
              <button className="control-btn" onClick={() => setShowEQModal(false)}>
                <XCircle size={24} />
              </button>
            </div>

            <div className="eq-presets">
              {Object.keys(EQ_PRESETS).map(preset => (
                <button 
                  key={preset}
                  className={`preset-btn ${activePreset === preset ? 'active' : ''}`}
                  onClick={() => applyPreset(preset)}
                >
                  {preset}
                </button>
              ))}
              <button className={`preset-btn ${activePreset === 'Custom' ? 'active' : ''}`}>
                Custom
              </button>
            </div>

            <div className="eq-sliders">
              {eqBands.map((val, i) => (
                <div key={i} className="eq-band">
                  <div className="eq-value">{val > 0 ? `+${val}` : val}</div>
                  <input 
                    type="range" 
                    className="vertical-slider"
                    min="-12" max="12" step="1"
                    value={val}
                    onChange={(e) => handleEqChange(i, e.target.value)}
                  />
                  <div className="eq-label">{EQ_LABELS[i]}</div>
                </div>
              ))}
            </div>
            <div style={{ textAlign: 'center', marginTop: '2rem', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
              -12dB hingga +12dB
            </div>
          </div>
        </div>
      )}

      {/* Donate Modal */}
      {showDonateModal && pendingSong && (
        <div className="modal-overlay" onClick={() => {
          setShowDonateModal(false);
          executeDownload(pendingSong);
        }}>
          <div className="modal-content fade-in" onClick={e => e.stopPropagation()}>
            <div className="modal-icon"><Heart size={40} fill="currentColor" /></div>
            <h2 style={{ marginBottom: '1rem', color: 'var(--text-primary)' }}>Dukung Kami</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
              Aplikasi ini gratis dan bebas iklan berkat dukungan Anda. Bantu kami menjaga server tetap menyala dengan berdonasi!
            </p>
            <div className="modal-buttons">
              <button className="btn-primary" onClick={() => {
                window.open('https://saweria.co/faishalnr22', '_blank'); 
                setShowDonateModal(false);
                executeDownload(pendingSong);
              }}>Donasi via Saweria ☕</button>
              <button className="btn-secondary" onClick={() => {
                setShowDonateModal(false);
                executeDownload(pendingSong);
              }}>Lewati & Unduh</button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className={`toast toast-${toast.type} fade-in`}>
          <span>{toast.message}</span>
          <button onClick={() => setToast(null)} style={{ background: 'transparent', border: 'none', color: 'inherit', cursor: 'pointer', marginLeft: '1rem', padding: '0' }}>
            <XCircle size={18} />
          </button>
        </div>
      )}
    </div>
  )
}

export default App
