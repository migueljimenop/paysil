import type { JWK } from "jose";

/** Respuesta de Dynamic Client Registration (RFC 7591). */
export interface ClientRegistrationResponse {
  client_id: string;
  client_id_issued_at?: number;
  client_secret?: string;
  client_secret_expires_at?: number;
  redirect_uris?: string[];
  grant_types?: string[];
  response_types?: string[];
  token_endpoint_auth_method?: string;
  jwks?: { keys: JWK[] };
}

/** Respuesta del endpoint de token OAuth2/OIDC. */
export interface TokenResponse {
  access_token: string;
  token_type: "Bearer";
  expires_in: number;
  id_token?: string;
  scope?: string;
}

/** Solicitud de autorización OIDC (query params). */
export interface AuthorizationRequest {
  client_id: string;
  response_type: "code" | "code id_token";
  redirect_uri: string;
  scope?: string;
  state?: string;
  code_challenge?: string;
  code_challenge_method?: "S256";
  request?: string;
}
