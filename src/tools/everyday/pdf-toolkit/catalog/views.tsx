"use client";

import { BookmarkStudio } from "../components/BookmarkStudio";
import { InvoiceForm } from "../components/InvoiceForm";
import { PdfViewer } from "../components/PdfViewer";
import { Scanner } from "../components/Scanner";
import { PdfEditor } from "../editor/PdfEditor";
import { PDF } from "../types";
import { TO_PDF_ACCEPT } from "./formats";

/** Interactive tools with their settings filled in, so the catalogue can load them on demand. */
export const EditView = () => <PdfEditor mode="edit" />;
export const AnnotateView = () => <PdfEditor mode="annotate" />;
export const FillView = () => <PdfEditor mode="fill" />;
export const SignView = () => <PdfEditor mode="sign" />;
export const RedactView = () => <PdfEditor mode="redact" />;
export const FormView = () => <PdfEditor mode="form" />;
export const CameraView = () => <Scanner camera />;
export const StraightenView = () => <Scanner camera={false} />;
export const InvoiceView = () => <InvoiceForm kind="plain" />;
export const EInvoiceView = () => <InvoiceForm kind="electronic" />;
export const AttachInvoiceView = () => <InvoiceForm kind="attach" />;
export const BookmarkView = () => <BookmarkStudio />;
export const PdfPrint = () => <PdfViewer accept={PDF} />;
export const AnyView = () => <PdfViewer accept={`${PDF},${TO_PDF_ACCEPT}`} />;
