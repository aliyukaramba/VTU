export class InsufficientFundsError extends Error {
  constructor(
    public readonly walletId: string,
    public readonly requestedKobo: number,
    public readonly availableKobo: number
  ) {
    super(
      `Wallet ${walletId} has insufficient funds: requested ${requestedKobo} kobo, available ${availableKobo} kobo`
    );
    this.name = "InsufficientFundsError";
  }
}

export class WalletFrozenError extends Error {
  constructor(public readonly walletId: string) {
    super(`Wallet ${walletId} is frozen and cannot process this operation`);
    this.name = "WalletFrozenError";
  }
}

export class DuplicateReferenceError extends Error {
  constructor(public readonly reference: string) {
    super(`A ledger entry with reference "${reference}" already exists`);
    this.name = "DuplicateReferenceError";
  }
}

export class WalletNotFoundError extends Error {
  constructor(public readonly ownerType: string, public readonly ownerId: string) {
    super(`No wallet found for ${ownerType}:${ownerId}`);
    this.name = "WalletNotFoundError";
  }
}
