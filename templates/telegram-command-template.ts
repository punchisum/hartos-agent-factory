type TelegramCommandContext = {
  userId: string;
  text: string;
};

export async function handleExampleCommand(ctx: TelegramCommandContext) {
  const authorized = Boolean(ctx.userId);
  if (!authorized) {
    return "You are not authorized for this command.";
  }

  return "Done.";
}
