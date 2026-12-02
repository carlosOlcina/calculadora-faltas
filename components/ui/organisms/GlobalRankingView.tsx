'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type {
  GlobalRankingEntry,
  RankTier,
  UserRankSummary,
} from '@/lib/interfaces/rank';
import {
  countUsersPerRankTier,
  filterRankingEntries,
  formatRankPercentage,
} from '@/lib/utils/rank-presentation';
import {
  Badge,
  Button,
  Heading,
  Icon,
  IconButton,
  Input,
  Label,
  LiveAnnouncer,
  Select,
  StatusBanner,
  Text,
} from '../atoms';
import {
  MyRankProgressCard,
  RankLadderGrid,
  RankTierBadge,
  RankingPodiumCard,
  WorkspaceTopbar,
} from '../molecules';

export interface GlobalRankingViewProps {
  userName: string;
  ranks: RankTier[];
  myRank: UserRankSummary | null;
  ranking: GlobalRankingEntry[];
  currentUser: GlobalRankingEntry | null;
  loading: boolean;
  errorMessage: string | null;
  pendingLogout: boolean;
  onReload: () => void;
  onLogout: () => void;
}

export function GlobalRankingView({
  userName,
  ranks,
  myRank,
  ranking,
  currentUser,
  loading,
  errorMessage,
  pendingLogout,
  onReload,
  onLogout,
}: GlobalRankingViewProps) {
  const searchInputId = useId();
  const rankFilterSelectId = useId();
  const currentUserRowRef = useRef<HTMLTableRowElement | null>(null);
  const pendingJumpRef = useRef(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [rankFilterId, setRankFilterId] = useState('all');
  const [highlightedCurrentUser, setHighlightedCurrentUser] = useState(false);
  const [liveMessage, setLiveMessage] = useState('');

  const isInitialLoading =
    loading && ranking.length === 0 && !myRank && ranks.length === 0;

  const { countsByRankId, unrankedCount } = countUsersPerRankTier(
    ranks,
    ranking,
  );
  const filteredEntries = filterRankingEntries(
    ranking,
    searchQuery,
    rankFilterId,
  );
  const podiumEntries = ranking.slice(0, 3);
  const leaderEntry = ranking[0] ?? null;
  const hasActiveFilters =
    searchQuery.trim() !== '' || rankFilterId !== 'all';

  const scrollAndFocusCurrentUserRow = () => {
    const row = currentUserRowRef.current;
    if (!row) {
      return;
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    row.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'center',
    });
    row.focus({ preventScroll: true });
    setHighlightedCurrentUser(true);

    if (currentUser) {
      setLiveMessage(
        `Mostrando tu posición #${currentUser.position} en el ranking global.`,
      );
    }
  };

  useEffect(() => {
    if (!highlightedCurrentUser) {
      return;
    }

    const timer = window.setTimeout(() => {
      setHighlightedCurrentUser(false);
    }, 1800);

    return () => window.clearTimeout(timer);
  }, [highlightedCurrentUser]);

  useEffect(() => {
    if (!pendingJumpRef.current) {
      return;
    }

    pendingJumpRef.current = false;
    const frame = window.requestAnimationFrame(() => {
      scrollAndFocusCurrentUserRow();
    });

    return () => window.cancelAnimationFrame(frame);
  });

  const handleJumpToCurrentUser = () => {
    if (!currentUser) {
      return;
    }

    if (hasActiveFilters) {
      pendingJumpRef.current = true;
      setSearchQuery('');
      setRankFilterId('all');
      return;
    }

    scrollAndFocusCurrentUserRow();
  };

  const handleSelectRankFilter = (nextRankId: string) => {
    setRankFilterId(nextRankId);

    if (nextRankId === 'all') {
      setLiveMessage(`Mostrando los ${ranking.length} participantes.`);
      return;
    }

    if (nextRankId === 'unranked') {
      setLiveMessage(`Filtrado por participantes sin rango asignado.`);
      return;
    }

    const selectedTier = ranks.find((tier) => tier.id === nextRankId);
    if (selectedTier) {
      const tierCount = countsByRankId.get(selectedTier.id) ?? 0;
      setLiveMessage(
        `Filtrado por rango ${selectedTier.name}: ${tierCount} ${tierCount === 1 ? 'estudiante' : 'estudiantes'}.`,
      );
    }
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setRankFilterId('all');
    setLiveMessage(`Filtros restablecidos. Mostrando ${ranking.length} participantes.`);
  };

  return (
    <>
      <WorkspaceTopbar
        userName={userName}
        activeSection="ranking"
        pendingLogout={pendingLogout}
        onLogout={onLogout}
      />

      <div className="cf-workspace-body">
        <LiveAnnouncer message={liveMessage} />

        <div className="cf-ranking-header">
          <div className="cf-section-title-group">
            <Heading level={1}>Ranking global</Heading>
            <Badge mono>
              {isInitialLoading
                ? '…'
                : `${ranking.length} ${ranking.length === 1 ? 'participante' : 'participantes'}`}
            </Badge>
          </div>

          <Button
            type="button"
            variant="secondary"
            size="compact"
            disabled={loading || pendingLogout}
            onClick={onReload}
          >
            <Icon name={loading && !isInitialLoading ? 'spinner' : 'rotate-ccw'} />
            {loading && !isInitialLoading ? 'Actualizando…' : 'Actualizar'}
          </Button>
        </div>

        {errorMessage ? (
          <StatusBanner tone="error">{errorMessage}</StatusBanner>
        ) : null}

        {isInitialLoading ? (
          <div
            className="cf-detail-loading"
            role="status"
            aria-busy="true"
            aria-label="Cargando ranking global"
          >
            <div className="cf-skeleton-duel">
              <div className="cf-skeleton-panel" />
              <div className="cf-skeleton-panel" />
            </div>
            <div className="cf-skeleton-block" />
            <div className="cf-skeleton-table" />
          </div>
        ) : (
          <>
            <div className="cf-ranking-duel">
              <RankingPodiumCard
                podiumEntries={podiumEntries}
                totalTiers={ranks.length || 8}
              />
              <MyRankProgressCard
                myRank={myRank}
                currentUserEntry={currentUser}
                leaderEntry={leaderEntry}
                totalParticipants={ranking.length}
                totalTiers={ranks.length || 8}
                onJumpToCurrentUser={handleJumpToCurrentUser}
              />
            </div>

            <section
              className="cf-subjects-section"
              aria-label="Clasificación completa"
            >
              <div className="cf-subjects-section-header">
                <div className="cf-section-title-group">
                  <Heading level={2} className="cf-subjects-section-title">
                    Clasificación por porcentaje de faltas
                  </Heading>
                  <Badge mono>
                    {filteredEntries.length} de {ranking.length}
                  </Badge>
                </div>

                {hasActiveFilters ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="compact"
                    onClick={handleResetFilters}
                  >
                    <Icon name="x" />
                    Limpiar filtros
                  </Button>
                ) : null}
              </div>

              <div className="cf-ranking-toolbar">
                <div className="cf-ranking-search">
                  <Label htmlFor={searchInputId} className="cf-sr-only">
                    Buscar estudiante por nombre
                  </Label>
                  <div className="cf-control-wrap">
                    <span className="cf-input-leading-icon" aria-hidden="true">
                      <Icon name="search" />
                    </span>
                    <Input
                      id={searchInputId}
                      type="search"
                      value={searchQuery}
                      onChange={(event) => setSearchQuery(event.target.value)}
                      placeholder="Buscar estudiante por nombre…"
                      className="cf-ranking-input-leading"
                      hasEndAction={searchQuery.length > 0}
                    />
                    {searchQuery.length > 0 ? (
                      <IconButton
                        variant="input-action"
                        aria-label="Limpiar búsqueda"
                        onClick={() => setSearchQuery('')}
                      >
                        <Icon name="x" />
                      </IconButton>
                    ) : null}
                  </div>
                </div>

                <div className="cf-ranking-filter">
                  <Label htmlFor={rankFilterSelectId} className="cf-sr-only">
                    Filtrar por nivel de rango
                  </Label>
                  <div className="cf-control-wrap">
                    <Select
                      id={rankFilterSelectId}
                      value={rankFilterId}
                      onChange={(event) =>
                        handleSelectRankFilter(event.target.value)
                      }
                    >
                      <option value="all">
                        Todos los rangos ({ranking.length})
                      </option>
                      {[...ranks].reverse().map((tier) => (
                        <option key={tier.id} value={tier.id}>
                          N{tier.level} · {tier.name} (
                          {countsByRankId.get(tier.id) ?? 0})
                        </option>
                      ))}
                      {unrankedCount > 0 ? (
                        <option value="unranked">
                          Sin rango ({unrankedCount})
                        </option>
                      ) : null}
                    </Select>
                    <span className="cf-select-chevron" aria-hidden="true">
                      <Icon name="chevron-down" />
                    </span>
                  </div>
                </div>
              </div>

              {ranking.length === 0 ? (
                <div className="cf-subjects-empty">
                  <Text variant="strong">
                    {errorMessage
                      ? 'No se pudo cargar la clasificación'
                      : 'Todavía no hay estudiantes en el ranking'}
                  </Text>
                  <Text variant="muted">
                    {errorMessage
                      ? 'Pulsa Actualizar para intentar cargar de nuevo los datos del servidor.'
                      : 'En cuanto existan cuentas registradas aparecerán ordenadas de mayor a menor porcentaje de faltas injustificadas.'}
                  </Text>
                </div>
              ) : filteredEntries.length === 0 ? (
                <div className="cf-subjects-empty">
                  <Text variant="strong">
                    Sin resultados para el filtro actual
                  </Text>
                  <Text variant="muted">
                    Ningún estudiante coincide con la búsqueda o el nivel de rango seleccionado.
                  </Text>
                  <div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="compact"
                      onClick={handleResetFilters}
                    >
                      Mostrar todos
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="cf-ranking-table-wrap">
                  <table className="cf-ranking-table">
                    <thead>
                      <tr>
                        <th scope="col">Puesto</th>
                        <th scope="col">Estudiante</th>
                        <th scope="col">Rango</th>
                        <th scope="col" data-align="end">
                          Ausencias
                        </th>
                        <th scope="col" data-align="end">
                          Horas
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredEntries.map((entry) => (
                        <tr
                          key={entry.userId}
                          ref={entry.isCurrentUser ? currentUserRowRef : undefined}
                          tabIndex={entry.isCurrentUser ? -1 : undefined}
                          className="cf-ranking-row"
                          data-place={String(entry.position)}
                          data-current-user={entry.isCurrentUser ? 'true' : 'false'}
                          data-highlighted={
                            entry.isCurrentUser && highlightedCurrentUser
                              ? 'true'
                              : 'false'
                          }
                        >
                          <td className="cf-ranking-cell-pos">
                            <span className="cf-ranking-pos cf-text-mono">
                              #{entry.position}
                            </span>
                          </td>
                          <td className="cf-ranking-cell-name">
                            <div className="cf-ranking-student">
                              <span>{entry.name}</span>
                              {entry.isCurrentUser ? (
                                <Badge tone="accent">Tú</Badge>
                              ) : null}
                            </div>
                          </td>
                          <td className="cf-ranking-cell-rank">
                            <RankTierBadge
                              rank={entry.rank}
                              totalTiers={ranks.length || 8}
                            />
                          </td>
                          <td className="cf-ranking-cell-pct" data-align="end">
                            <span className="cf-ranking-pct cf-text-mono">
                              {formatRankPercentage(entry.absencePercentage)} %
                            </span>
                          </td>
                          <td className="cf-ranking-cell-hours" data-align="end">
                            <span className="cf-ranking-hours cf-text-mono">
                              {entry.totalMissedHours} /{' '}
                              {entry.effectiveCourseTotalHours} h
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <RankLadderGrid
              ranks={ranks}
              currentRankId={myRank?.rank?.id ?? null}
              selectedRankId={rankFilterId}
              countsByRankId={countsByRankId}
              onSelectRank={handleSelectRankFilter}
            />
          </>
        )}
      </div>
    </>
  );
}
