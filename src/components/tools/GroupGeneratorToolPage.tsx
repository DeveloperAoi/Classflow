import React, { useState } from 'react';
import { UsersRound, Printer, Save, ArrowRightLeft, Trash2, Users } from 'lucide-react';
import { useClassFlow } from '../../context/ClassFlowContext';
import { SavedGroupSet } from '../../types/classflow';

interface MemberItem {
  id: string;
  name: string;
  attribute?: string;
}

interface GroupBucket {
  id: string;
  name: string;
  members: MemberItem[];
}

export const GroupGeneratorToolPage: React.FC = () => {
  const { classes, students, savedGroupSets, setSavedGroupSets, addToast } = useClassFlow();

  const [rawText, setRawText] = useState('');
  const [splitMode, setSplitMode] = useState<'byGroups' | 'bySize'>('byGroups');
  const [groupCount, setGroupCount] = useState(4);
  const [groupSize, setGroupSize] = useState(4);
  const [balanceByAttribute, setBalanceByAttribute] = useState(false);
  const [groups, setGroups] = useState<GroupBucket[]>([]);
  const [selectedMember, setSelectedMember] = useState<{ groupId: string; memberId: string } | null>(null);

  const loadFromClass = (classId: string) => {
    const list = students
      .filter((s) => s.classId === classId)
      .sort((a, b) => a.attendanceNumber - b.attendanceNumber);
    if (list.length === 0) {
      addToast('選択したクラスに生徒がいません。', 'warning');
      return;
    }
    setRawText(list.map((s) => s.name).join('\n'));
    addToast(`${list.length}名の名簿を読み込みました。`, 'success');
  };

  const parseMembers = (): MemberItem[] => {
    return rawText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line, idx) => {
        const [name, attr] = line.split(',').map((s) => s.trim());
        return {
          id: `gm_${Date.now()}_${idx}`,
          name: name || line,
          attribute: attr || undefined,
        };
      });
  };

  const shuffleArray = <T,>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const handleGenerate = () => {
    const members = parseMembers();
    if (members.length < 2) {
      addToast('2名以上のメンバーを入力してください。', 'warning');
      return;
    }

    const numGroups =
      splitMode === 'byGroups'
        ? Math.max(1, Math.min(members.length, groupCount))
        : Math.max(1, Math.ceil(members.length / Math.max(1, groupSize)));

    const buckets: GroupBucket[] = Array.from({ length: numGroups }, (_, i) => ({
      id: `grp_${i + 1}_${Date.now()}`,
      name: `グループ ${i + 1}`,
      members: [],
    }));

    if (balanceByAttribute) {
      // Group members by optional attribute label, shuffle within each, and round-robin distribute
      const byAttr = new Map<string, MemberItem[]>();
      for (const m of members) {
        const key = m.attribute || '_none';
        if (!byAttr.has(key)) byAttr.set(key, []);
        byAttr.get(key)!.push(m);
      }
      let cursor = 0;
      for (const list of byAttr.values()) {
        for (const m of shuffleArray(list)) {
          buckets[cursor % numGroups].members.push(m);
          cursor++;
        }
      }
    } else {
      shuffleArray(members).forEach((m, idx) => {
        buckets[idx % numGroups].members.push(m);
      });
    }

    setGroups(buckets);
    setSelectedMember(null);
  };

  const handleMemberClick = (groupId: string, memberId: string) => {
    if (!selectedMember) {
      setSelectedMember({ groupId, memberId });
      return;
    }
    if (selectedMember.groupId === groupId && selectedMember.memberId === memberId) {
      setSelectedMember(null);
      return;
    }
    // Move or swap
    setGroups((prev) => {
      const srcGrp = prev.find((g) => g.id === selectedMember.groupId);
      const dstGrp = prev.find((g) => g.id === groupId);
      if (!srcGrp || !dstGrp) return prev;
      const srcMember = srcGrp.members.find((m) => m.id === selectedMember.memberId);
      const dstMember = dstGrp.members.find((m) => m.id === memberId);
      if (!srcMember || !dstMember) return prev;

      return prev.map((g) => {
        if (g.id === srcGrp.id && g.id === dstGrp.id) return g;
        if (g.id === srcGrp.id) {
          return {
            ...g,
            members: g.members.map((m) => (m.id === srcMember.id ? dstMember : m)),
          };
        }
        if (g.id === dstGrp.id) {
          return {
            ...g,
            members: g.members.map((m) => (m.id === dstMember.id ? srcMember : m)),
          };
        }
        return g;
      });
    });
    setSelectedMember(null);
  };

  const moveSelectedToGroup = (targetGroupId: string) => {
    if (!selectedMember || selectedMember.groupId === targetGroupId) return;
    setGroups((prev) => {
      const srcGrp = prev.find((g) => g.id === selectedMember.groupId);
      const member = srcGrp?.members.find((m) => m.id === selectedMember.memberId);
      if (!member) return prev;
      return prev.map((g) => {
        if (g.id === selectedMember.groupId) {
          return { ...g, members: g.members.filter((m) => m.id !== member.id) };
        }
        if (g.id === targetGroupId) {
          return { ...g, members: [...g.members, member] };
        }
        return g;
      });
    });
    setSelectedMember(null);
  };

  const handleSave = () => {
    if (groups.length === 0) return;
    const item: SavedGroupSet = {
      id: `gset_${Date.now()}`,
      title: `グループ編成 (${new Date().toLocaleDateString('ja-JP')})`,
      createdAt: new Date().toISOString(),
      groups,
    };
    setSavedGroupSets((prev) => [item, ...prev]);
    addToast('グループ編成結果を保存しました。', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 no-print">
        {/* Input & Options */}
        <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">メンバー入力</h3>
            {classes.length > 0 && (
              <div className="flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-[#4F6EF7]" />
                <select
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) loadFromClass(e.target.value);
                  }}
                  className="px-2 py-1 rounded-lg border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-xs"
                >
                  <option value="" disabled>
                    クラスから読込
                  </option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <textarea
            rows={7}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder={"1行に1名ずつ入力してください。\n任意属性で均等分けする場合は「名前,属性」の形式で入力できます。\n例:\n田中,リーダー\n佐藤"}
            className="w-full px-3 py-2.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 text-xs leading-relaxed"
          />

          <div className="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              onClick={() => setSplitMode('byGroups')}
              className={`flex-1 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                splitMode === 'byGroups' ? 'bg-white dark:bg-slate-900 shadow-xs' : 'text-[#64748B]'
              }`}
            >
              グループ数で指定
            </button>
            <button
              onClick={() => setSplitMode('bySize')}
              className={`flex-1 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                splitMode === 'bySize' ? 'bg-white dark:bg-slate-900 shadow-xs' : 'text-[#64748B]'
              }`}
            >
              1グループの人数で指定
            </button>
          </div>

          {splitMode === 'byGroups' ? (
            <div>
              <label className="block text-xs text-[#64748B] mb-1">グループ数</label>
              <input
                type="number"
                min={1}
                max={20}
                value={groupCount}
                onChange={(e) => setGroupCount(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 font-mono text-sm"
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs text-[#64748B] mb-1">1グループあたりの人数</label>
              <input
                type="number"
                min={1}
                max={20}
                value={groupSize}
                onChange={(e) => setGroupSize(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-[#E8ECF2] dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-800 font-mono text-sm"
              />
            </div>
          )}

          <label className="flex items-start gap-2 text-xs text-[#64748B] dark:text-slate-400 cursor-pointer">
            <input
              type="checkbox"
              checked={balanceByAttribute}
              onChange={(e) => setBalanceByAttribute(e.target.checked)}
              className="mt-0.5 accent-[#4F6EF7]"
            />
            <span>カンマ区切りの任意ラベル（役割など）を各班に均等分散する</span>
          </label>

          <button
            onClick={handleGenerate}
            className="w-full py-2.5 px-4 rounded-xl bg-[#4F6EF7] hover:bg-[#3F5EE6] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <UsersRound className="w-4 h-4" />
            グループを作成する
          </button>
        </div>

        {/* Result Area */}
        <div className="lg:col-span-2 rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold">編成結果</h3>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                メンバーをクリックして別のメンバーまたはグループをクリックすると手動で入れ替え・移動できます。
              </p>
            </div>
            {groups.length > 0 && (
              <div className="flex items-center gap-2">
                <button
                  onClick={handleSave}
                  className="px-3 py-1.5 rounded-xl border border-[#E8ECF2] dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  保存
                </button>
                <button
                  onClick={() => window.print()}
                  className="px-3 py-1.5 rounded-xl bg-[#4F6EF7]/10 text-[#4F6EF7] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  印刷
                </button>
              </div>
            )}
          </div>

          {groups.length === 0 ? (
            <div className="py-16 text-center text-sm text-[#64748B] dark:text-slate-400">
              左側からメンバーを入力して「グループを作成する」を押してください。
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {groups.map((grp) => (
                <div
                  key={grp.id}
                  className="rounded-xl border border-[#E8ECF2] dark:border-slate-800 bg-[#F7F8FA] dark:bg-slate-800/50 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={grp.name}
                      onChange={(e) =>
                        setGroups((prev) =>
                          prev.map((g) => (g.id === grp.id ? { ...g, name: e.target.value } : g))
                        )
                      }
                      className="font-semibold text-sm bg-transparent border-b border-transparent focus:border-[#4F6EF7] focus:outline-none w-full"
                    />
                    <span className="text-xs font-mono text-[#64748B] shrink-0 tabular-nums">
                      {grp.members.length}名
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {grp.members.map((m) => {
                      const isSelected =
                        selectedMember?.groupId === grp.id && selectedMember?.memberId === m.id;
                      return (
                        <button
                          key={m.id}
                          onClick={() => handleMemberClick(grp.id, m.id)}
                          className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-between transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#4F6EF7] text-white'
                              : 'bg-white dark:bg-slate-900 border border-[#E8ECF2] dark:border-slate-700 hover:border-[#4F6EF7]'
                          }`}
                        >
                          <span>{m.name}</span>
                          {m.attribute && (
                            <span className={`text-[10px] ${isSelected ? 'text-white/80' : 'text-[#64748B]'}`}>
                              {m.attribute}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {selectedMember && selectedMember.groupId !== grp.id && (
                    <button
                      onClick={() => moveSelectedToGroup(grp.id)}
                      className="w-full py-1.5 rounded-lg border border-dashed border-[#4F6EF7] text-[#4F6EF7] text-xs font-medium flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <ArrowRightLeft className="w-3 h-3" />
                      このグループへ移動
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Saved Group Sets */}
      {savedGroupSets.length > 0 && (
        <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3 no-print">
          <h3 className="text-sm font-semibold">保存済みのグループ編成</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {savedGroupSets.map((set) => (
              <div
                key={set.id}
                className="p-3.5 rounded-xl border border-[#E8ECF2] dark:border-slate-800 flex items-center justify-between gap-2"
              >
                <button
                  onClick={() => setGroups(set.groups)}
                  className="text-left min-w-0 flex-1 cursor-pointer"
                >
                  <div className="text-sm font-medium truncate">{set.title}</div>
                  <div className="text-xs text-[#64748B] tabular-nums">{set.groups.length}グループ</div>
                </button>
                <button
                  onClick={() => setSavedGroupSets((prev) => prev.filter((s) => s.id !== set.id))}
                  className="p-1.5 text-[#94A3B8] hover:text-[#E05252] cursor-pointer"
                  aria-label="削除"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
