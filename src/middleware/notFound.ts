import type { Request, Response, NextFunction } from "express"

export const notFound = (req: Request, res: Response, next: NextFunction) => {
  // Ignorar requisições do PeerJS - elas são tratadas pelo ExpressPeerServer
  if (req.path.startsWith('/peerjs')) {
    return next(); // Deixar o ExpressPeerServer processar
  }
  
  const error = new Error(`Rota não encontrada - ${req.originalUrl}`)
  res.status(404)
  next(error)
}
