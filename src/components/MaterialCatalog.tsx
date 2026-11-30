import React, { useMemo } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useHolo } from '../context/HoloContext';
import {
  Play,
  Pause,
  Edit2,
  Trash2,
  Heart,
  Plus,
  Film,
  Image as ImageIcon,
  FolderOpen,
} from 'lucide-react';
import { EducationalMaterial } from '../types';

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

export const MaterialCatalog: React.FC = () => {
  const {
    materials,
    selectedMaterial,
    isPlaying,
    selectMaterial,
    playMaterial,
    stopPlayback,
    openCreateModal,
    openEditModal,
    openDeleteModal,
    toggleFavorite,
    searchQuery,
    setSearchQuery,
    selectedCategory,
    setSelectedCategory,
    setMobileTab,
  } = useHolo();

  const reduceMotion = useReducedMotion();

  // Extract unique categories & compute counts (including Favorit)
  const { categories, categoryCounts } = useMemo(() => {
    const set = new Set<string>();
    set.add('Semua');
    const favCount = materials.filter((m) => m.isFavorite).length;
    if (favCount > 0 || selectedCategory === 'Favorit') {
      set.add('Favorit');
    }
    const counts: Record<string, number> = {
      Semua: materials.length,
      Favorit: favCount,
    };
    materials.forEach((m) => {
      set.add(m.category);
      counts[m.category] = (counts[m.category] || 0) + 1;
    });
    return {
      categories: Array.from(set),
      categoryCounts: counts,
    };
  }, [materials, selectedCategory]);

  const filteredMaterials = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return materials.filter((m) => {
      const matchQuery =
        !q ||
        m.title.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.explanation.toLowerCase().includes(q) ||
        (m.tftSummaryPoints || []).some((pt) => pt.toLowerCase().includes(q));

      const matchCategory =
        selectedCategory === 'Semua'
          ? true
          : selectedCategory === 'Favorit'
          ? m.isFavorite
          : m.category === selectedCategory;

      return matchQuery && matchCategory;
    });
  }, [materials, searchQuery, selectedCategory]);

  const formatDuration = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = Math.floor(secs % 60);
    return `${mins}:${rem < 10 ? '0' : ''}${rem}`;
  };

  const handleItemSelect = (m: EducationalMaterial) => {
    selectMaterial(m);
    if (window.innerWidth < 768) {
      setMobileTab('stage');
    }
  };

  const handlePlayToggleClick = (e: React.MouseEvent, m: EducationalMaterial) => {
    e.stopPropagation();
    const isThisPlaying = selectedMaterial?.id === m.id && isPlaying;
    if (isThisPlaying) {
      stopPlayback();
    } else {
      playMaterial(m);
      if (window.innerWidth < 768) {
        setMobileTab('stage');
      }
    }
  };

  return (
    <div className="card-widget material-catalog-card" id="catalogSection">
      {/* Header Row */}
      <div className="catalog-header-row">
        <div className="flex items-center gap-2">
          <h2 className="card-widget-title">Daftar Materi</h2>
          <span className="catalog-count-badge" title="Jumlah materi ditampilkan">
            {filteredMaterials.length}
          </span>
        </div>

        <button
          type="button"
          className="btn-catalog-add"
          onClick={openCreateModal}
          title="Tambah materi pembelajaran baru"
        >
          <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>Tambah</span>
        </button>
      </div>

      {/* Category Filter Pills with Sliding Spring Indicator */}
      <div className="category-scroll-container" role="tablist" aria-label="Filter Kategori Materi">
        {categories.map((cat) => {
          const count = categoryCounts[cat] || 0;
          const isCatSelected = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={isCatSelected}
              className={`cat-filter-pill ${isCatSelected ? 'active' : ''}`}
              onClick={() => setSelectedCategory(cat)}
            >
              {isCatSelected && (
                <motion.span
                  layoutId="activeCatFilterBg"
                  className="cat-filter-pill-bg"
                  transition={{ type: 'spring', bounce: 0.15, duration: 0.36 }}
                />
              )}
              <span className="relative z-10 flex items-center gap-1.5">
                <span>{cat}</span>
                <span className="cat-filter-count">{count}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Scrollable Material List */}
      <div className="material-catalog-list" id="materialListContainer">
        <AnimatePresence mode="popLayout" initial={false}>
          {filteredMaterials.length === 0 ? (
            <motion.div
              key="empty-catalog"
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.2, ease: EASE_OUT }}
              className="empty-catalog-state"
            >
              <div className="empty-catalog-icon">
                <FolderOpen className="w-6 h-6 stroke-[1.8]" />
              </div>
              <div className="empty-catalog-title">
                {searchQuery || selectedCategory !== 'Semua'
                  ? 'Materi tidak ditemukan'
                  : 'Belum ada materi pembelajaran'}
              </div>
              <p className="empty-catalog-desc">
                {searchQuery
                  ? `Tidak ada materi yang cocok dengan "${searchQuery}".`
                  : selectedCategory === 'Favorit'
                  ? 'Belum ada materi favorit. Klik ikon hati pada materi untuk menyimpan ke favorit.'
                  : 'Tambahkan materi gambar atau video MP4 beserta ringkasan TFT dan naskah narasinya.'}
              </p>
              {searchQuery || selectedCategory !== 'Semua' ? (
                <button
                  type="button"
                  className="btn-catalog-add"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('Semua');
                  }}
                >
                  Tampilkan Semua Materi
                </button>
              ) : (
                <button
                  type="button"
                  className="btn-catalog-add"
                  onClick={openCreateModal}
                >
                  + Tambah Materi Baru
                </button>
              )}
            </motion.div>
          ) : (
            filteredMaterials.map((m) => {
              const isSelected = selectedMaterial?.id === m.id;
              const isItemPlaying = isSelected && isPlaying;
              const isVideo =
                m.mediaType.includes('video') ||
                Boolean(m.mediaUrl.match(/\.(mp4|webm|mov)(\?.*)?$/i));

              return (
                <motion.div
                  key={m.id}
                  layout={reduceMotion ? false : 'position'}
                  initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.2, ease: EASE_OUT }}
                  className={`track-item ${isSelected ? 'active' : ''} ${
                    isItemPlaying ? 'playing' : ''
                  }`}
                  onClick={() => handleItemSelect(m)}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="selectedMaterialHighlight"
                      className="track-item-active-bg"
                      transition={{ type: 'spring', bounce: 0.12, duration: 0.36 }}
                    />
                  )}

                  {/* Left side: Thumbnail + Info */}
                  <div className="track-info-left relative z-10">
                    <div className="track-thumb-wrap">
                      <img
                        src={m.thumbnailUrl || m.mediaUrl}
                        alt={m.title}
                        className="track-thumb"
                      />
                      <span
                        className="media-type-pill-icon"
                        title={isVideo ? 'Materi Video MP4' : 'Materi Gambar Visual'}
                      >
                        {isVideo ? (
                          <Film className="w-2.5 h-2.5" />
                        ) : (
                          <ImageIcon className="w-2.5 h-2.5" />
                        )}
                      </span>
                    </div>

                    <div className="track-text">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="track-title" title={m.title}>
                          {m.title}
                        </span>
                        {isItemPlaying && (
                          <div className="mini-equalizer flex-shrink-0" title="Sedang Ditayangkan">
                            <span className="eq-bar eq-bar-1" />
                            <span className="eq-bar eq-bar-2" />
                            <span className="eq-bar eq-bar-3" />
                          </div>
                        )}
                      </div>

                      <div className="track-meta-row">
                        <span className="track-category-tag truncate">{m.category}</span>
                        <span className="track-meta-dot md:hidden xl:inline">•</span>
                        <span className="md:hidden xl:inline">{isVideo ? 'Video' : 'Gambar'}</span>
                        <span className="track-meta-dot flex-shrink-0">•</span>
                        <span className="tabular-nums flex-shrink-0">{formatDuration(m.duration)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Right side: Quick Action Buttons */}
                  <div
                    className="track-actions-right relative z-10"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      className={`track-icon-btn ${m.isFavorite ? 'is-fav' : ''}`}
                      title={m.isFavorite ? 'Hapus dari favorit' : 'Simpan ke favorit'}
                      onClick={() => toggleFavorite(m.id)}
                    >
                      <Heart
                        className={`w-3.5 h-3.5 transition-transform duration-150 ${
                          m.isFavorite ? 'fill-rose-500 text-rose-500 scale-110' : ''
                        }`}
                      />
                    </button>

                    <button
                      type="button"
                      className="track-icon-btn"
                      title="Edit materi"
                      onClick={() => openEditModal(m)}
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      className="track-icon-btn delete-btn"
                      title="Hapus materi"
                      onClick={() => openDeleteModal(m)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      className={`track-play-btn ${isItemPlaying ? 'is-playing' : ''}`}
                      title={
                        isItemPlaying
                          ? 'Jeda penayangan materi ini'
                          : 'Tampilkan materi ini ke perangkat'
                      }
                      onClick={(e) => handlePlayToggleClick(e, m)}
                    >
                      {isItemPlaying ? (
                        <Pause className="w-3.5 h-3.5 fill-current stroke-[0]" />
                      ) : (
                        <Play className="w-3.5 h-3.5 fill-current ml-0.5 stroke-[0]" />
                      )}
                    </button>
                  </div>
                </motion.div>
              );
            })
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
