import { Divider, PageHeader, SectionHeader } from '@/design-system'
import { FeedItem } from '@/components/circulation/FeedItem'
import {
  SendCirculationForm,
  type IntentStatusAction,
  type SendCirculationAction,
} from '@/components/circulation/SendCirculationForm'
import type { CirculationEntry } from '@/types/domain'

type Props = {
  feed: readonly CirculationEntry[]
  send?: SendCirculationAction
  checkStatus?: IntentStatusAction
}

export function CirculationScreen({ feed, send, checkStatus }: Props) {
  return (
    <>
      <PageHeader
        title="Circulação"
        description="Cada transferência carrega uma mensagem. O feed é público porque o reconhecimento também é."
      />

      <SectionHeader title="Feed recente" />
      {feed.length === 0 ? (
        <p>Ainda não há circulações. Seja a primeira a reconhecer alguém.</p>
      ) : (
        feed.map((entry) => <FeedItem key={entry.id} entry={entry} />)
      )}

      <Divider />

      <SendCirculationForm send={send} checkStatus={checkStatus} />
    </>
  )
}
