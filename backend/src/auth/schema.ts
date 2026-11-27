// GraphQL types for users and login. Extends Query and Mutation from ../schema.ts.
import { DEMO_SESSION_HOURS } from './config';

export const authTypeDefs = `#graphql
    "A registered user. Only public fields: the password hash and the sessions never leave the backend."
    type User {
    id: ID!
    "Lowercase, 3 to 30 characters: a-z, 0-9 and _."
    username: String!
    createdAt: String!
    }

    input CredentialsInput {
    username: String!
    password: String!
    }

    extend type Query {
    "The logged-in user, or null when the request has no valid session cookie."
    me: User
    }

    extend type Mutation {
    """
    Creates a user and logs in (sets the session cookie).
    Errors: BAD_USER_INPUT with extensions.field and extensions.reason, and USERNAME_TAKEN.
    """
    register(input: CredentialsInput!): User!

    "Logs in and sets the session cookie. Errors: INVALID_CREDENTIALS and TOO_MANY_ATTEMPTS."
    login(input: CredentialsInput!): User!

    """
    Logs in as the shared demo user without a password and sets the session cookie. The session
    lasts ${DEMO_SESSION_HOURS} hours. Errors: DEMO_USER_MISSING when the demo user has not been created.
    """
    loginAsDemo: User!

    "Ends the session and clears the cookie. Returns true also if nobody was logged in."
    logout: Boolean!
    }
`;
