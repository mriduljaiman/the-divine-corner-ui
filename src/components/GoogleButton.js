// Google sign-in button with its own provider: the Google script then loads only on the
// login and register pages instead of on every page of the shop.
import { GoogleOAuthProvider, GoogleLogin } from '@react-oauth/google';

export default function GoogleButton(props) {
  return (
    <GoogleOAuthProvider clientId={process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || ''}>
      <GoogleLogin {...props} />
    </GoogleOAuthProvider>
  );
}
