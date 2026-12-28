export type ActionState = {
  ok: boolean;
  errors: {
    title?: string[];
    description?: string[];
    form?: string[];
    dueAt?: string[];
  };
};

export const initialActionState: ActionState = {
  ok: false,
  errors: {},
};
