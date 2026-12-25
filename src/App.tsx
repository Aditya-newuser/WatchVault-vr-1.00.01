import { useState } from 'react';
import { CheckCircle2, Info, X } from 'lucide-react';
import { AddCustomView } from './components/AddCustomView';
import { AppShell } from './components/AppShell';
import { ExploreView } from './components/ExploreView';
import { HomeView } from './components/HomeView';
import { ImportPlaylistView } from './components/ImportPlaylistView';
import { LibraryView } from './components/LibraryView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProfileView } from './components/ProfileView';
import { StatsView } from './components/StatsView';
import { TitleDetailModal } from './components/TitleDetailModal';
import { useVaultStore } from './hooks/useVaultStore';
import type { AppRoute, LibraryTab, MediaItem } from './types/vault';

export default function App() {
  const store = useVaultStore();
  const [route, setRoute] = useState<AppRoute>('home');
  const [previousRoute, setPreviousRoute] = useState<AppRoute>('home');
  const [exploreQuery, setExploreQuery] = useState('');
  const [libraryTab, setLibraryTab] = useState<LibraryTab>('watched');
  const [prefillCustomTitle, setPrefillCustomTitle] = useState('');
  const [detailItemId, setDetailItemId] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<MediaItem | null>(null);

  const navigate = (next: AppRoute) => {
    if (next === 'add-custom' || next === 'import-playlist') {
      setPreviousRoute(route);
    }
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleBackFromTaskFlow = () => {
    setPrefillCustomTitle('');
    setRoute(
      previousRoute === 'add-custom' || previousRoute === 'import-playlist'
        ? 'home'
        : previousRoute
    );
  };

  const activeDetailItem = detailItemId
    ? store.items.find((i) => i.id === detailItemId) || null
    : previewItem;

  const isUnsavedPreview = Boolean(!detailItemId && previewItem);

  const handleOpenDetail = (item: MediaItem) => {
    const exists = store.items.some((i) => i.id === item.id);
    if (exists) {
      setPreviewItem(null);
      setDetailItemId(item.id);
    } else {
      setDetailItemId(null);
      setPreviewItem(item);
    }
  };

  const isTaskFlow = route === 'add-custom' || route === 'import-playlist';

  return (
    <>
      <AppShell
        route={route}
        onNavigate={navigate}
        totalSaved={store.stats.totalSaved}
        watchingCount={store.stats.watchingItems.length}
        totalHours={store.stats.totalHours}
        ownerName={store.preferences.vaultOwnerName}
        avatarUrl={store.preferences.avatarUrl}
        showFab={route === 'home' || route === 'library' || route === 'explore'}
        hideNav={isTaskFlow}
      >
        {route === 'home' && (
          <HomeView
            items={store.items}
            preferences={store.preferences}
            stats={store.stats}
            onNavigate={navigate}
            onSearchSubmit={(q) => {
              setExploreQuery(q);
              navigate('explore');
            }}
            onAdvanceEpisode={store.advanceEpisode}
            onToggleWatched={store.toggleWatched}
            onToggleReminder={store.toggleReminder}
            onStartWatching={(id) => store.updateItemStatus(id, 'watching')}
            onOpenDetail={handleOpenDetail}
            onToggleSection={store.toggleHomeSection}
            onOpenLibraryTab={(tab) => {
              setLibraryTab(tab);
              navigate('library');
            }}
          />
        )}

        {route === 'explore' && (
          <ExploreView
            items={store.items}
            initialQuery={exploreQuery}
            onQueryChange={setExploreQuery}
            onToggleWatched={store.toggleWatched}
            onSaveExternal={store.upsertExternalItem}
            onToggleReminder={store.toggleReminder}
            onOpenDetail={handleOpenDetail}
            onAddCustom={(title) => {
              setPrefillCustomTitle(title);
              navigate('add-custom');
            }}
          />
        )}

        {route === 'library' && (
          <LibraryView
            items={store.items}
            activeTab={libraryTab}
            onTabChange={setLibraryTab}
            onToggleWatched={store.toggleWatched}
            onAdvanceEpisode={store.advanceEpisode}
            onStartWatching={(id) => {
              store.updateItemStatus(id, 'watching');
              setLibraryTab('watching');
            }}
            onOpenDetail={(item) => setDetailItemId(item.id)}
            onAddCustom={() => {
              setPrefillCustomTitle('');
              navigate('add-custom');
            }}
            onImportPlaylist={() => navigate('import-playlist')}
          />
        )}

        {route === 'stats' && (
          <StatsView
            items={store.items}
            activities={store.activities}
            stats={store.stats}
            onOpenDetail={(item) => setDetailItemId(item.id)}
          />
        )}

        {route === 'profile' && (
          <ProfileView
            preferences={store.preferences}
            totalSaved={store.stats.totalSaved}
            totalHours={store.stats.totalHours}
            reminderCount={store.stats.reminderItems.length}
            estimatedMemoryMb={store.stats.estimatedMemoryMb}
            onUpdatePreferences={store.updatePreferences}
            onOpenImportPlaylist={() => navigate('import-playlist')}
            onExportJson={store.exportVaultAsJson}
            onExportCsv={store.exportVaultAsCsv}
            onSyncNow={store.syncCatalogNow}
            onResetVault={store.resetVault}
            onShowToast={store.showToast}
          />
        )}

        {route === 'add-custom' && (
          <AddCustomView
            prefillTitle={prefillCustomTitle}
            onBack={handleBackFromTaskFlow}
            onAdd={store.addItem}
            onGoToLibrary={() => {
              setLibraryTab('watch_later');
              navigate('library');
            }}
          />
        )}

        {route === 'import-playlist' && (
          <ImportPlaylistView
            existingItems={store.items}
            onBack={handleBackFromTaskFlow}
            onImport={store.importItems}
            onGoToLibrary={() => {
              setLibraryTab('watch_later');
              navigate('library');
            }}
          />
        )}
      </AppShell>

      {/* Title Detail Modal / Drawer */}
      {activeDetailItem && (
        <TitleDetailModal
          item={activeDetailItem}
          isUnsavedPreview={isUnsavedPreview}
          onSaveExternal={(item, status) => {
            store.upsertExternalItem(item, status);
            setPreviewItem(null);
            setDetailItemId(item.id);
          }}
          onClose={() => {
            setDetailItemId(null);
            setPreviewItem(null);
          }}
          onUpdateStatus={store.updateItemStatus}
          onUpdateFields={store.updateItemFields}
          onToggleEpisode={store.toggleEpisodeNumber}
          onAdvanceEpisode={store.advanceEpisode}
          onToggleReminder={store.toggleReminder}
          onDelete={store.deleteItem}
        />
      )}

      {/* Undoable Toast Notice */}
      {store.toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-4 right-4 md:left-auto md:right-6 md:max-w-sm z-50 px-4 py-3 rounded-xl bg-[#181B24] dark:bg-[#252834] text-white border border-white/15 shadow-xl flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {store.toast.tone === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-completed-green shrink-0" aria-hidden="true" />
            ) : (
              <Info className="w-4 h-4 text-cyan-accent shrink-0" aria-hidden="true" />
            )}
            <span className="text-xs font-medium truncate">{store.toast.message}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {store.toast.undoAction && (
              <button
                type="button"
                onClick={() => {
                  store.toast?.undoAction?.();
                  store.dismissToast();
                }}
                className="text-xs font-semibold text-cyan-accent hover:underline cursor-pointer"
              >
                Undo
              </button>
            )}
            <button
              type="button"
              onClick={store.dismissToast}
              aria-label="Dismiss notification"
              className="text-white/60 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <OfflineIndicator />
    </>
  );
}
