import { useState, useEffect, useCallback } from "react";
import type { GameRecord, SettingsInfo, RankTier } from "../types";
import {
  getSettings,
  saveSettings,
  getAllGameRecords,
  addGameRecord,
  bulkPutGameRecords,
  updateGameRecord,
  deleteGameRecord,
  clearAllGameRecords,
} from "../lib/db";
import { calcDanPoint, calculateNewRank } from "../lib/mahjongLogic";

async function fetchComputedState() {
  const s = await getSettings();
  const rawRecords = await getAllGameRecords();
  rawRecords.sort((a, b) => {
    if (a.date !== b.date) {
      return a.date.localeCompare(b.date);
    }
    const timeA = a.time ?? "";
    const timeB = b.time ?? "";
    if (timeA !== timeB) {
      return timeA.localeCompare(timeB);
    }
    return a.id.localeCompare(b.id);
  });

  let curRank = s.initialRank;
  let curPt = s.initialPt;

  const computedRecords = rawRecords.map((record, idx) => {
    const ptDiff = calcDanPoint(record.room, record.rule, curRank, record.rank, record.finalScore);
    const { newRank, newPt } = calculateNewRank(curRank, curPt, ptDiff);

    const computed: GameRecord = {
      ...record,
      startRank: curRank,
      pointChanged: ptDiff,
      endRank: newRank,
      endRankPt: newPt,
      gameIndex: idx + 1,
    };

    curRank = newRank;
    curPt = newPt;

    return computed;
  });

  return { s, computedRecords, curRank, curPt };
}

export function useGameData() {
  const [settings, setSettingsState] = useState<SettingsInfo | null>(null);
  const [records, setRecords] = useState<GameRecord[]>([]);
  const [currentRank, setCurrentRank] = useState<RankTier>("雀豪1");
  const [currentPt, setCurrentPt] = useState<number>(1400);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    const { s, computedRecords, curRank, curPt } = await fetchComputedState();
    setSettingsState(s);
    setRecords(computedRecords);
    setCurrentRank(curRank);
    setCurrentPt(curPt);
    setLoading(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchComputedState().then(({ s, computedRecords, curRank, curPt }) => {
      if (cancelled) return;
      setSettingsState(s);
      setRecords(computedRecords);
      setCurrentRank(curRank);
      setCurrentPt(curPt);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSaveSettings = useCallback(async (newSettings: SettingsInfo) => {
    await saveSettings(newSettings);
    await loadData();
  }, [loadData]);

  const handleAddRecord = useCallback(async (record: GameRecord) => {
    await addGameRecord(record);
    await loadData();
  }, [loadData]);

  const handleBulkAddRecords = useCallback(async (newRecords: GameRecord[]) => {
    if (newRecords.length === 0) return;
    await bulkPutGameRecords(newRecords);
    await loadData();
  }, [loadData]);

  const handleUpdateRecord = useCallback(async (id: string, updated: Partial<GameRecord>) => {
    await updateGameRecord(id, updated);
    await loadData();
  }, [loadData]);

  const handleDeleteRecord = useCallback(async (id: string) => {
    await deleteGameRecord(id);
    await loadData();
  }, [loadData]);

  const handleClearAll = useCallback(async () => {
    await clearAllGameRecords();
    await loadData();
  }, [loadData]);

  return {
    settings,
    records,
    currentRank,
    currentPt,
    loading,
    refresh: loadData,
    handleSaveSettings,
    handleAddRecord,
    handleBulkAddRecords,
    handleUpdateRecord,
    handleDeleteRecord,
    handleClearAll,
  };
}