import { Divider, InfoBox, PageHeader } from '@/design-system'
import { RedeemCodeFlow, type RedeemAction } from '@/components/scholarships/RedeemCodeFlow'

const howItWorks = [
  'Cada código é único e vale um resgate por pessoa',
  'São distribuídos por parceiros comunitários, facilitadores e pela própria USP',
  'Têm data de validade: códigos expirados são invalidados automaticamente',
  'O uso é rastreado para o relatório de impacto, sem expor dados pessoais',
] as const

export function ScholarshipsScreen({ redeem }: { redeem?: RedeemAction }) {
  return (
    <>
      <PageHeader
        title="Bolsas e códigos de distribuição"
        description="A porta de entrada para quem ainda não tem histórico de circulação. Resgate um código e comece a participar."
      />

      <RedeemCodeFlow redeem={redeem} />

      <Divider />

      <InfoBox title="Como funcionam os códigos" icon="ticket" items={howItWorks} />
    </>
  )
}
