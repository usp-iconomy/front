import { Suspense, lazy } from 'react'
import type { ClassKey } from 'keycloakify/login'
import DefaultPage from 'keycloakify/login/DefaultPage'
import buttonStyles from '../../../src/design-system/primitives/Button/Button.module.css'
import fieldStyles from '../../../src/design-system/primitives/Field/Field.module.css'
import type { KcContext } from './KcContext'
import { useI18n } from './i18n'
import Template from './Template'
import './fonts'
import './login.css'

const UserProfileFormFields = lazy(() => import('keycloakify/login/UserProfileFormFields'))
const LoginPageExpired = lazy(() => import('./pages/LoginPageExpired'))

// Inputs and buttons carry the web app's own Field and Button classes; login.css styles
// the rest through the class keys Keycloakify emits (e.g. `.kcFormGroupClass`). No PatternFly.
const classes = {
  kcInputClass: fieldStyles.control,
  kcButtonClass: `${buttonStyles.button} ${buttonStyles.md}`,
  kcButtonPrimaryClass: buttonStyles.primary,
  kcButtonDefaultClass: buttonStyles.secondary,
  kcButtonBlockClass: buttonStyles.fullWidth,
} satisfies { [key in ClassKey]?: string }

export default function KcPage({ kcContext }: { kcContext: KcContext }) {
  const { i18n } = useI18n({ kcContext })

  return (
    <Suspense>
      {kcContext.pageId === 'login-page-expired.ftl' ? (
        <LoginPageExpired kcContext={kcContext} i18n={i18n} classes={classes} Template={Template} doUseDefaultCss={false} />
      ) : (
        <DefaultPage
          kcContext={kcContext}
          i18n={i18n}
          classes={classes}
          Template={Template}
          doUseDefaultCss={false}
          UserProfileFormFields={UserProfileFormFields}
          doMakeUserConfirmPassword
        />
      )}
    </Suspense>
  )
}
