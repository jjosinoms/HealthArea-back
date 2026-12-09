// eslint-disable-next-line @typescript-eslint/no-var-requires
const jwt = require("jsonwebtoken");


export interface JwtPayload {
  userId: string;
  iat?: number;
  exp?: number;
}

export const generateToken = (userId: string): string => {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET não está definido");
  }
  return jwt.sign({ userId }, process.env.JWT_SECRET, { 
    expiresIn: process.env.JWT_EXPIRES_IN || "8h" 
  });
};

export const verifyToken = (token: string): JwtPayload => {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET não está definido");
  }
  return jwt.verify(token, process.env.JWT_SECRET) as JwtPayload;
};