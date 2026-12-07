import type { PageProps } from 'keycloakify/login/pages/PageProps'
import { getKcClsx } from 'keycloakify/login/lib/kcClsx'
import type { I18n } from '../i18n'
import type { KcContext } from '../KcContext'

/** Keycloak's version glues "Clique aqui" links into a sentence; two plain actions read better. */
export default function LoginPageExpired(props: PageProps<Extract<KcContext, { pageId: 'login-page-expired.ftl' }>, I18n>) {
  const { kcContext, i18n, doUseDefaultCss, Template, classes } = props
  const { kcClsx } = getKcClsx({ doUseDefaultCss, classes })
  const { url } = kcContext

  return (
    <Template kcContext={kcContext} i18n={i18n} doUseDefaultCss={doUseDefaultCss} classes={classes} headerNode="Esta página expirou">
      <p className="instruction">Você ficou um tempo sem interagir e o formulário perdeu a validade.</p>
      <div id="kc-form-buttons">
        <a id="loginContinueLink" href={url.loginAction} className={kcClsx('kcButtonClass', 'kcButtonPrimaryClass')}>
          Continuar de onde parei
        </a>
        <a id="loginRestartLink" href={url.loginRestartFlowUrl} className={kcClsx('kcButtonClass', 'kcButtonDefaultClass')}>
          Começar de novo
        </a>
      </div>
    </Template>
  )
}
