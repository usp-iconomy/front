import { createGetKcContextMock } from 'keycloakify/login/KcContext'
import type { KcContextExtension, KcContextExtensionPerPage } from './KcContext'

/** Dev-only preview of a page without Keycloak: `npm run dev`, then `/?page=login.ftl`. */
export const { getKcContextMock } = createGetKcContextMock({
  kcContextExtension: { themeName: 'usp-iconomy', properties: {} } satisfies KcContextExtension,
  kcContextExtensionPerPage: {} satisfies KcContextExtensionPerPage,
  // Closest to the `iconomy` realm in usp-iconomy/api that the mock types allow.
  overrides: {
    locale: { currentLanguageTag: 'pt-BR' },
    realm: { displayName: 'USP Iconomy', registrationEmailAsUsername: true },
  },
  overridesPerPage: {
    'login.ftl': { realm: { loginWithEmailAllowed: true } },
    'login-reset-password.ftl': { realm: { loginWithEmailAllowed: true } },
    // With registrationEmailAsUsername, Keycloak leaves `username` out of the profile.
    'register.ftl': { profile: { attributesByName: { username: undefined } } },
    // In the realm the text is a localization override, which reaches the theme this way.
    'terms.ftl': {
      'x-keycloakify': {
        messages: {
          termsText: 'Ao participar do piloto USP Iconomy você concorda com o uso dos seus dados para fins de pesquisa.',
        },
      },
    },
  },
})
