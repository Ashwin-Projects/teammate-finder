import React, { useCallback, useEffect, useState } from "react"
import { useShallow } from "zustand/react/shallow"
import { useStore, type Competition } from "../store/useStore"
import { Button } from "../components/ui/button"

const dateFormatter = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" })

function formatDates(start: string | null, end: string | null): string {
  if (!start && !end) return "Dates to be announced"
  const fmt = (d: string) => dateFormatter.format(new Date(d))
  if (start && end) return `${fmt(start)} – ${fmt(end)}`
  return start ? `Starts ${fmt(start)}` : `Ends ${fmt(end as string)}`
}

const STATUS_LABEL: Partial<Record<Competition["status"], string>> = {
  APPROVED: "Open",
  ACTIVE: "Live",
}

export const Competitions: React.FC = () => {
  // Subscribe only to competition state so chat/socket updates don't re-render this page
  const { competitions, competitionsLoading, fetchCompetitions, joinCompetition, leaveCompetition } = useStore(
    useShallow((s) => ({
      competitions: s.competitions,
      competitionsLoading: s.competitionsLoading,
      fetchCompetitions: s.fetchCompetitions,
      joinCompetition: s.joinCompetition,
      leaveCompetition: s.leaveCompetition,
    }))
  )
  const [loadError, setLoadError] = useState<string | null>(null)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({})

  const load = useCallback(() => {
    fetchCompetitions()
      .then(() => setLoadError(null))
      .catch((err: Error) => setLoadError(err.message || "Could not load competitions."))
  }, [fetchCompetitions])

  useEffect(() => {
    load()
  }, [load])

  const toggleMembership = async (competition: Competition) => {
    setPendingId(competition.id)
    setRowErrors((prev) => ({ ...prev, [competition.id]: "" }))
    try {
      if (competition.isJoined) {
        await leaveCompetition(competition.id)
      } else {
        await joinCompetition(competition.id)
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Something went wrong. Try again."
      setRowErrors((prev) => ({ ...prev, [competition.id]: message }))
    } finally {
      setPendingId(null)
    }
  }

  return (
    <div className="w-full max-w-container-max mx-auto p-gutter md:p-xl space-y-xl">
      <div className="border-b border-border pb-lg">
        <h1 className="font-headline text-[32px] font-bold text-on-surface leading-tight">Competitions</h1>
        <p className="text-body-base text-text-dim mt-xs max-w-[65ch]">
          Join a competition to form a team for it. Only members of a competition can be added to its teams.
        </p>
      </div>

      {competitionsLoading && competitions.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-[100px] gap-sm" role="status">
          <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="font-mono text-[12px] text-text-dim">Loading competitions...</p>
        </div>
      ) : loadError ? (
        <div className="max-w-[500px] mx-auto py-[80px] text-center flex flex-col gap-lg items-center" role="alert">
          <span className="material-symbols-outlined text-[36px] text-error">error</span>
          <div>
            <h2 className="font-headline text-[20px] font-bold text-on-surface">Couldn't load competitions</h2>
            <p className="text-body-base text-text-dim mt-sm">{loadError}</p>
          </div>
          <Button variant="outline" onClick={load}>Try again</Button>
        </div>
      ) : competitions.length === 0 ? (
        <div className="max-w-[500px] mx-auto py-[80px] text-center flex flex-col gap-lg items-center">
          <div className="w-16 h-16 rounded-full bg-surface-container border border-border flex items-center justify-center text-text-muted">
            <span className="material-symbols-outlined text-[36px]">emoji_events</span>
          </div>
          <div>
            <h2 className="font-headline text-[20px] font-bold text-on-surface">No open competitions yet</h2>
            <p className="text-body-base text-text-dim mt-sm leading-relaxed">
              Competitions appear here once an admin approves them. Check back soon.
            </p>
          </div>
        </div>
      ) : (
        <ul className="border border-border rounded divide-y divide-border bg-surface">
          {competitions.map((competition) => {
            const busy = pendingId === competition.id
            const error = rowErrors[competition.id]
            return (
              <li key={competition.id} className="p-lg flex flex-col md:flex-row md:items-start gap-md">
                <div className="flex-1 min-w-0 space-y-sm">
                  <div className="flex flex-wrap items-center gap-sm">
                    <h2 className="font-headline text-title-md font-bold text-on-surface break-words">
                      {competition.name}
                    </h2>
                    {STATUS_LABEL[competition.status] && (
                      <span className="font-mono text-[10px] uppercase tracking-wider px-sm py-[2px] rounded border border-primary/30 text-primary bg-primary/10">
                        {STATUS_LABEL[competition.status]}
                      </span>
                    )}
                    {competition.isJoined && (
                      <span className="font-mono text-[10px] uppercase tracking-wider px-sm py-[2px] rounded border border-border text-on-surface bg-surface-container flex items-center gap-xs">
                        <span className="material-symbols-outlined text-[12px]">check</span>
                        Joined
                      </span>
                    )}
                  </div>

                  {competition.description && (
                    <p className="text-body-base text-text-muted leading-relaxed max-w-[75ch]">{competition.description}</p>
                  )}

                  <dl className="flex flex-wrap gap-x-lg gap-y-xs text-[13px] text-text-dim">
                    <div className="flex items-center gap-xs">
                      <dt className="material-symbols-outlined text-[16px]" aria-label="Dates">calendar_today</dt>
                      <dd className="tabular-nums">{formatDates(competition.startDate, competition.endDate)}</dd>
                    </div>
                    <div className="flex items-center gap-xs">
                      <dt className="material-symbols-outlined text-[16px]" aria-label="Maximum team size">group</dt>
                      <dd className="tabular-nums">Teams of up to {competition.maxTeamSize}</dd>
                    </div>
                    {competition.organizer && (
                      <div className="flex items-center gap-xs">
                        <dt className="material-symbols-outlined text-[16px]" aria-label="Organizer">apartment</dt>
                        <dd>{competition.organizer}</dd>
                      </div>
                    )}
                  </dl>

                  {competition.requiredSkills.length > 0 && (
                    <div className="flex flex-wrap gap-xs" aria-label="Required skills">
                      {competition.requiredSkills.map((skill) => (
                        <span
                          key={skill}
                          className="font-mono text-[10px] px-sm py-[2px] bg-surface-container border border-border rounded text-on-surface"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  )}

                  {error && (
                    <p className="text-[13px] text-error" role="alert">{error}</p>
                  )}
                </div>

                <Button
                  variant={competition.isJoined ? "outline" : "primary"}
                  className="shrink-0 md:w-[120px]"
                  isLoading={busy}
                  disabled={busy}
                  onClick={() => toggleMembership(competition)}
                  aria-label={`${competition.isJoined ? "Leave" : "Join"} ${competition.name}`}
                >
                  {competition.isJoined ? "Leave" : "Join"}
                </Button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
