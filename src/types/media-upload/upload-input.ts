export type UploadInput = {
  file: File;
  purpose?: string;
  /** Identidade do anexo no compositor: é por ela que a pílula lê o envio daquele arquivo. */
  attachment?: string;
};
