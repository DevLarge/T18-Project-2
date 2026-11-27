import { gql } from '@apollo/client';

export interface User {
  id: string;
  username: string;
  createdAt: string;
}

export interface MeData {
  /** null when nobody is logged in. */
  me: User | null;
}

/** Who is logged in. The browser sends the session cookie with every request. */
export const ME_QUERY = gql`
  query Me {
    me {
      id
      username
      createdAt
    }
  }
`;

export const REGISTER_MUTATION = gql`
  mutation Register($input: CredentialsInput!) {
    register(input: $input) {
      id
      username
      createdAt
    }
  }
`;

export const LOGIN_MUTATION = gql`
  mutation Login($input: CredentialsInput!) {
    login(input: $input) {
      id
      username
      createdAt
    }
  }
`;

/** Logs in as the shared demo user, without a password. */
export const LOGIN_AS_DEMO_MUTATION = gql`
  mutation LoginAsDemo {
    loginAsDemo {
      id
      username
      createdAt
    }
  }
`;

export const LOGOUT_MUTATION = gql`
  mutation Logout {
    logout
  }
`;
